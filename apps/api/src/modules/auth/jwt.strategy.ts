import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../common/prisma.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly prisma: PrismaService) {
    const secret = process.env.JWT_SECRET;
    const isTest = process.env.NODE_ENV === 'test';
    if (!secret || (!isTest && secret.length < 16)) {
      throw new Error(
        'JWT_SECRET es obligatorio y debe tener al menos 16 caracteres.',
      );
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: { sub: string; email: string; role: string }) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
        documentType: true,
        documentNum: true,
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Usuario no valido o suspendido.');
    }

    return user;
  }
}
