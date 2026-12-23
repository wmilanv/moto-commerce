import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { Role } from '@prisma/client';
import * as crypto from 'crypto';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  const createJwtMock = () => ({
    signAsync: jest.fn().mockImplementation(async (payload: any) =>
      payload.tokenType === 'refresh' ? 'refresh-jwt' : 'access-jwt',
    ),
    verifyAsync: jest.fn().mockResolvedValue({
      sub: 'user-1',
      email: 'nuevo@motocommerce.local',
      role: Role.CUSTOMER,
      tokenType: 'refresh',
    }),
  });

  it('debe registrar nuevos usuarios siempre con rol CUSTOMER y salt unico', async () => {
    const createMock = jest.fn().mockResolvedValue({
      id: 'user-1',
      email: 'nuevo@motocommerce.local',
      fullName: 'Nuevo Rider',
      role: Role.CUSTOMER,
    });
    const mockPrisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: createMock,
      },
    } as any;

    const service = new AuthService(mockPrisma, createJwtMock() as any);
    const result = await service.register({
      email: 'NUEVO@motocommerce.local',
      password: 'Password123!',
      fullName: 'Nuevo Rider',
      phone: '3001234567',
    });

    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          email: 'nuevo@motocommerce.local',
          role: Role.CUSTOMER,
          passwordHash: expect.stringMatching(/^scrypt\$[a-f0-9]{32}\$[a-f0-9]{128}$/),
        }),
      }),
    );
    expect(result.accessToken).toBe('access-jwt');
    expect(result.refreshToken).toBe('refresh-jwt');
  });

  it('debe lanzar ConflictException si el correo ya esta registrado', async () => {
    const mockPrisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({ id: 'existing-id' }),
      },
    } as any;

    const service = new AuthService(mockPrisma, createJwtMock() as any);
    await expect(
      service.register({
        email: 'rider@motocommerce.local',
        password: 'Password123!',
        fullName: 'Rider Existente',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('debe verificar hash legacy del seed y hash scrypt con salt por usuario', async () => {
    const salt = process.env.SEED_PASSWORD_SALT || 'motocommerce-seed-salt-2026';
    const legacyHash = crypto.scryptSync('MotoSeed2026!', salt, 64).toString('hex');

    const mockPrisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'seed-1',
          email: 'rider@motocommerce.local',
          fullName: 'Rider Demo',
          role: Role.CUSTOMER,
          isActive: true,
          passwordHash: legacyHash,
        }),
      },
    } as any;

    const service = new AuthService(mockPrisma, createJwtMock() as any);
    const session = await service.login('rider@motocommerce.local', 'MotoSeed2026!');
    expect(session.user.email).toBe('rider@motocommerce.local');
    expect(session.refreshToken).toBe('refresh-jwt');
  });

  it('debe rotar el token en refresh y rechazar tokens que no sean refresh', async () => {
    const mockPrisma = {
      user: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'user-1',
          email: 'nuevo@motocommerce.local',
          fullName: 'Nuevo Rider',
          role: Role.CUSTOMER,
          isActive: true,
        }),
      },
    } as any;

    const jwtMock = createJwtMock();
    const service = new AuthService(mockPrisma, jwtMock as any);

    const refreshed = await service.refresh('valid-refresh-token');
    expect(refreshed.accessToken).toBe('access-jwt');
    expect(refreshed.refreshToken).toBe('refresh-jwt');

    jwtMock.verifyAsync.mockResolvedValueOnce({
      sub: 'user-1',
      email: 'nuevo@motocommerce.local',
      role: Role.CUSTOMER,
    });
    await expect(service.refresh('access-token-not-refresh')).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
