import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { IS_PUBLIC_KEY } from './decorators.js';
import { verifyAuthToken, type AuthTokenPayload } from './token.util.js';

export interface AuthenticatedRequest extends Request {
  user?: AuthTokenPayload;
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly configService: ConfigService,
  ) {}

  canActivate(context: ExecutionContext): boolean {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedException('Authentication required. Please log in.');
    }

    const token = authHeader.slice(7).trim();
    const secret =
      this.configService.get<string>('JWT_SECRET') || 'libraryms-dev-secret-key-change-me';
    const payload = verifyAuthToken(token, secret);
    if (!payload) {
      throw new UnauthorizedException('Session expired or invalid token. Please log in again.');
    }

    request.user = payload;
    return true;
  }
}
