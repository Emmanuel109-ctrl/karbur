import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { IS_PUBLIC_KEY } from './decorators';
import { apiError } from './api-error';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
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

    try {
      const payload = await this.jwt.verifyAsync(token);
      if (payload.type === 'refresh') throw new Error('refresh token refuse');
      request.user = payload;
      return true;
    } catch {
      throw apiError(401, 'UNAUTHORIZED', 'Jeton invalide ou expire.');
    }
  }
}
