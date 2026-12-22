import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY } from './decorators';
import { apiError } from './api-error';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest();
    const header: string = request.headers['authorization'] ?? '';
    const [type, token] = header.split(' ');

    if (type !== 'Bearer' || !token) {
      throw apiError(401, 'UNAUTHORIZED', 'Authentification requise.');
    }

    let payload: any;
    try {
      payload = await this.jwt.verifyAsync(token);
      if (payload.type === 'refresh') throw new Error('refresh token refuse');
    } catch {
      throw apiError(401, 'UNAUTHORIZED', 'Jeton invalide ou expire.');
    }

    // Le compte est relu a chaque requete : une desactivation ou un changement
    // de role / de station s'applique immediatement, sans attendre l'expiration du jeton.
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: { isActive: true, role: true, stationId: true, fullName: true },
    });
    if (!user) throw apiError(401, 'UNAUTHORIZED', 'Compte introuvable.');
    if (!user.isActive) {
      throw apiError(403, 'ACCOUNT_DISABLED', 'Ce compte a été désactivé. Contactez l’administrateur.');
    }
    request.user = { ...payload, role: user.role, stationId: user.stationId ?? null, fullName: user.fullName };
    return true;
  }
}
