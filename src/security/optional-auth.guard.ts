import { Injectable, ExecutionContext } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard } from './auth.guard';

@Injectable()
export class OptionalAuthGuard extends JwtAuthGuard {
  constructor(
    reflector: Reflector,
    private configService: ConfigService,
  ) {
    super(reflector);
  }

  canActivate(context: ExecutionContext) {
    const isDevelopment =
      this.configService.get<string>('NODE_ENV') === 'development';

    if (isDevelopment) {
      // In development, set a mock user
      const request = context.switchToHttp().getRequest();
      request.user = {
        userId: 'dev-user-123',
        email: 'dev@test.com',
        role: 'user',
      };
      return true;
    }

    // In production, use normal JWT auth
    return super.canActivate(context);
  }
}
