import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { randomBytes, randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { apiError } from '../common/api-error';
import { LoginDto, OtpRequestDto, OtpVerifyDto, RegisterDto, UpdateMeDto } from './dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private refreshSecret() {
    return this.config.get('JWT_REFRESH_SECRET') || `${this.config.get('JWT_SECRET')}_refresh`;
  }

  private sanitize(user: any) {
    if (!user) return user;
    const { passwordHash, ...rest } = user;
    return rest;
  }

  private async issueTokens(user: any) {
    const payload = { sub: user.id, role: user.role, stationId: user.stationId ?? null, fullName: user.fullName };
    const accessToken = await this.jwt.signAsync(payload, {
      secret: this.config.get('JWT_SECRET'),
      expiresIn: this.config.get('JWT_EXPIRES_IN') || '1h',
    });
    const refreshToken = await this.jwt.signAsync(
      { ...payload, type: 'refresh' },
      { secret: this.refreshSecret(), expiresIn: this.config.get('JWT_REFRESH_EXPIRES_IN') || '30d' },
    );
    return { accessToken, refreshToken, expiresIn: 3600 };
  }

  async register(dto: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (existing) throw apiError(409, 'PHONE_ALREADY_USED', 'Ce numero est deja inscrit.');

    // Un compte agent est rattache des l'inscription a une station active choisie
    // par l'agent ; un compte client reste sans station.
    const role = dto.role === 'AGENT' ? 'AGENT' : 'CLIENT';
    let stationId: string | null = null;
    if (role === 'AGENT') {
      if (!dto.stationId) {
        throw apiError(400, 'STATION_REQUIRED', 'Choisissez la station a laquelle vous etes rattache.');
      }
      const station = await this.prisma.station.findFirst({
        where: { id: dto.stationId, isActive: true },
        select: { id: true },
      });
      if (!station) throw apiError(400, 'STATION_NOT_FOUND', 'Station introuvable ou inactive.');
      stationId = station.id;
    }

    const password = dto.password || randomBytes(16).toString('hex');
    const user = await this.prisma.user.create({
      data: {
        phone: dto.phone,
        fullName: dto.fullName,
        passwordHash: bcrypt.hashSync(password, 10),
        role,
        stationId,
        ...(role === 'CLIENT' ? { wallet: { create: { balance: 0 } } } : {}),
      },
    });
    await this.prisma.audit(
      { sub: user.id, fullName: user.fullName },
      role === 'AGENT' ? 'AGENT_REGISTER' : 'CLIENT_REGISTER',
      'User',
      user.id,
      role === 'AGENT' ? { stationId } : undefined,
    );
    return { user: this.sanitize(user), tokens: await this.issueTokens(user) };
  }

  /** Stations actives proposees lors de l'inscription d'un agent. */
  async signupStations() {
    const stations = await this.prisma.station.findMany({
      where: { isActive: true },
      select: { id: true, name: true, city: true, district: true },
      orderBy: [{ name: 'asc' }],
    });
    return { data: stations };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { phone: dto.phone },
      include: { station: { select: { id: true, name: true, city: true } } },
    });
    if (!user || !user.passwordHash || !bcrypt.compareSync(dto.password, user.passwordHash)) {
      throw apiError(401, 'INVALID_CREDENTIALS', 'Telephone ou mot de passe incorrect.');
    }
    if (!user.isActive) {
      throw apiError(403, 'ACCOUNT_DISABLED', 'Ce compte a été désactivé. Contactez l’administrateur.');
    }
    return { user: this.sanitize(user), tokens: await this.issueTokens(user) };
  }

  async requestOtp(dto: OtpRequestDto) {
    const user = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (!user) throw apiError(404, 'USER_NOT_FOUND', 'Aucun compte pour ce numero.');

    const code = String(Math.floor(100000 + Math.random() * 900000));
    await this.prisma.otpCode.deleteMany({ where: { phone: dto.phone } });
    await this.prisma.otpCode.create({
      data: { phone: dto.phone, code, expiresAt: new Date(Date.now() + 5 * 60 * 1000) },
    });

    const response: Record<string, unknown> = { message: 'Code envoye.' };
    if (this.config.get('NODE_ENV') !== 'production') response.devCode = code;
    return response;
  }

  async verifyOtp(dto: OtpVerifyDto) {
    const otp = await this.prisma.otpCode.findFirst({
      where: { phone: dto.phone },
      orderBy: { createdAt: 'desc' },
    });
    if (!otp) throw apiError(400, 'OTP_NOT_FOUND', 'Aucun code en attente.');
    if (otp.expiresAt < new Date()) throw apiError(400, 'OTP_EXPIRED', 'Code expire.');
    if (otp.attempts >= 5) throw apiError(429, 'OTP_TOO_MANY_ATTEMPTS', 'Trop de tentatives.');

    if (otp.code !== dto.code) {
      await this.prisma.otpCode.update({ where: { id: otp.id }, data: { attempts: { increment: 1 } } });
      throw apiError(400, 'OTP_INVALID', 'Code incorrect.');
    }

    const user = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (!user) throw apiError(404, 'USER_NOT_FOUND', 'Aucun compte pour ce numero.');
    if (!user.isActive) throw apiError(403, 'ACCOUNT_DISABLED', 'Ce compte a été désactivé. Contactez l’administrateur.');

    await this.prisma.otpCode.deleteMany({ where: { phone: dto.phone } });
    return { user: this.sanitize(user), tokens: await this.issueTokens(user) };
  }

  async refresh(refreshToken: string) {
    let payload: any;
    try {
      payload = await this.jwt.verifyAsync(refreshToken, { secret: this.refreshSecret() });
    } catch {
      throw apiError(401, 'UNAUTHORIZED', 'Jeton de renouvellement invalide ou expire.');
    }
    if (payload.type !== 'refresh') throw apiError(401, 'UNAUTHORIZED', 'Jeton de renouvellement invalide.');

    const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user) throw apiError(401, 'UNAUTHORIZED', 'Compte introuvable.');
    if (!user.isActive) throw apiError(403, 'ACCOUNT_DISABLED', 'Ce compte a été désactivé. Contactez l’administrateur.');
    return this.issueTokens(user);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { station: { select: { id: true, name: true, city: true } } },
    });
    if (!user) throw apiError(404, 'USER_NOT_FOUND', 'Compte introuvable.');
    return this.sanitize(user);
  }

  async updateMe(userId: string, dto: UpdateMeDto) {
    const data: Record<string, unknown> = {};
    for (const key of ['fullName', 'email', 'vehicle', 'preferredProductId'] as const) {
      if (dto[key] !== undefined) data[key] = dto[key];
    }
    const user = await this.prisma.user.update({ where: { id: userId }, data });
    return this.sanitize(user);
  }

  newId() {
    return randomUUID();
  }
}
