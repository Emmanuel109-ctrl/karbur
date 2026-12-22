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
    if (dto.role && dto.role !== 'CLIENT') {
      throw apiError(
        403,
        'AGENT_SELF_REGISTRATION_DISABLED',
        'Les comptes agents sont créés par l’administrateur de leur station.',
      );
    }

    const existing = await this.prisma.user.findUnique({ where: { phone: dto.phone } });
    if (existing) throw apiError(409, 'PHONE_ALREADY_USED', 'Ce numero est deja inscrit.');

    // L'inscription publique cree uniquement des comptes clients, rattaches a
    // aucun station. Les agents et administrateurs sont crees par l'administration.
    const password = dto.password || randomBytes(16).toString('hex');
    const user = await this.prisma.user.create({
      data: {
        phone: dto.phone,
        fullName: dto.fullName,
        passwordHash: bcrypt.hashSync(password, 10),
        role: 'CLIENT',
        stationId: null,
        vehicleType: dto.vehicleType ?? null,
        vehicleLabel: dto.vehicleLabel?.trim() || null,
        wallet: { create: { balance: 0 } },
      },
    });
    await this.prisma.audit(
      { sub: user.id, fullName: user.fullName },
      'CLIENT_REGISTER',
      'User',
      user.id,
      { vehicleType: user.vehicleType ?? null },
    );
    return { user: this.sanitize(user), tokens: await this.issueTokens(user) };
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
    for (const key of ['fullName', 'email', 'vehicle', 'vehicleType', 'vehicleLabel', 'preferredProductId'] as const) {
      if (dto[key] !== undefined) data[key] = dto[key];
    }
    if (dto.vehicleLabel !== undefined) {
      data.vehicleLabel = dto.vehicleLabel?.trim() || null;
      data.vehicle = dto.vehicleLabel?.trim() || null;
    }
    if (dto.vehicleType !== undefined && dto.vehicleType === null && dto.vehicleLabel === undefined) {
      data.vehicle = null;
    }
    const user = await this.prisma.user.update({ where: { id: userId }, data });
    return this.sanitize(user);
  }

  newId() {
    return randomUUID();
  }
}
