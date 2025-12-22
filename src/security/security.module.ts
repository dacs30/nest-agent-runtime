import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { JwtStrategy } from './jwt.strategy';
import { JwtAuthGuard } from './auth.guard';
import { OptionalAuthGuard } from './optional-auth.guard';
import { PiiFilterService } from './pii-filter.service';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('security.jwtSecret'),
        signOptions: {
          expiresIn: '7d',
        },
      }),
    }),
  ],
  providers: [JwtStrategy, JwtAuthGuard, OptionalAuthGuard, PiiFilterService],
  exports: [
    JwtAuthGuard,
    OptionalAuthGuard,
    PiiFilterService,
    PassportModule,
    JwtModule,
  ],
})
export class SecurityModule {}
