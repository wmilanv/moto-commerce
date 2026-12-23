import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Role } from '@prisma/client';
import * as crypto from 'crypto';
import { PrismaService } from '../../common/prisma.service';

export interface AuthUserPayload {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}

export interface AuthSessionResult {
  accessToken: string;
  refreshToken: string;
  user: AuthUserPayload;
}

interface RefreshJwtPayload {
  sub: string;
  email: string;
  role: Role;
  tokenType?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async login(email: string, password: string): Promise<AuthSessionResult> {
    const normalizedEmail = email.trim().toLowerCase();
    const user = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
        passwordHash: true,
      },
    });

    if (!user || !user.isActive || !this.verifyPassword(password, user.passwordHash)) {
      throw new UnauthorizedException('Credenciales invalidas.');
    }

    return this.issueSession({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });
  }

  async register(dto: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
  }): Promise<AuthSessionResult> {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.prisma.user.findUnique({
      where: { email: normalizedEmail },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException('Ya existe una cuenta registrada con ese correo.');
    }

    const passwordHash = this.hashPasswordWithRandomSalt(dto.password);

    const created = await this.prisma.user.create({
      data: {
        email: normalizedEmail,
        passwordHash,
        fullName: dto.fullName.trim(),
        phone: dto.phone?.trim() || undefined,
        role: Role.CUSTOMER,
        isActive: true,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
      },
    });

    return this.issueSession(created);
  }

  async refresh(refreshToken: string): Promise<AuthSessionResult> {
    if (!refreshToken) {
      throw new UnauthorizedException('Sesion expirada.');
    }

    let payload: RefreshJwtPayload;
    try {
      payload = await this.jwtService.verifyAsync<RefreshJwtPayload>(refreshToken);
    } catch {
      throw new UnauthorizedException('Token de refresco invalido o expirado.');
    }

    if (payload.tokenType !== 'refresh' || !payload.sub) {
      throw new UnauthorizedException('Token de refresco invalido.');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException('Usuario inactivo o no encontrado.');
    }

    return this.issueSession({
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      role: user.role,
    });
  }

  private async issueSession(user: AuthUserPayload): Promise<AuthSessionResult> {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync({
        sub: user.id,
        email: user.email,
        role: user.role,
      }),
      this.jwtService.signAsync(
        {
          sub: user.id,
          email: user.email,
          role: user.role,
          tokenType: 'refresh',
        },
        { expiresIn: '30d' },
      ),
    ]);

    return {
      accessToken,
      refreshToken,
      user,
    };
  }

  private hashPasswordWithRandomSalt(plain: string): string {
    const saltHex = crypto.randomBytes(16).toString('hex');
    const derivedHex = crypto.scryptSync(plain, saltHex, 64).toString('hex');
    return `scrypt$${saltHex}$${derivedHex}`;
  }

  private verifyPassword(plain: string, storedHash: string): boolean {
    if (storedHash.startsWith('scrypt$')) {
      const parts = storedHash.split('$');
      if (parts.length !== 3) return false;
      const [, saltHex, hashHex] = parts;
      if (!saltHex || !hashHex) return false;

      const derivedHex = crypto.scryptSync(plain, saltHex, 64).toString('hex');
      const a = Buffer.from(derivedHex, 'hex');
      const b = Buffer.from(hashHex, 'hex');
      if (a.length === 0 || a.length !== b.length) return false;
      return crypto.timingSafeEqual(a, b);
    }

    const legacySalt = process.env.SEED_PASSWORD_SALT || 'motocommerce-seed-salt-2026';
    const derivedHex = crypto.scryptSync(plain, legacySalt, 64).toString('hex');

    const a = Buffer.from(derivedHex, 'hex');
    const b = Buffer.from(storedHash, 'hex');
    if (a.length === 0 || a.length !== b.length) {
      return false;
    }
    return crypto.timingSafeEqual(a, b);
  }
}
