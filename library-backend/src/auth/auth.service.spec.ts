import { describe, expect, it, vi, beforeEach } from 'vitest';
import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service.js';
import { UserRole } from '../users/entities/user.entity.js';
import { hashPassword } from './password.util.js';
import { verifyAuthToken } from './token.util.js';

describe('AuthService', () => {
  let service: AuthService;
  let userRepo: {
    count: ReturnType<typeof vi.fn>;
    save: ReturnType<typeof vi.fn>;
    findOneBy: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    createQueryBuilder: ReturnType<typeof vi.fn>;
  };
  let memberRepo: {
    save: ReturnType<typeof vi.fn>;
    findOneBy: ReturnType<typeof vi.fn>;
  };
  let queryBuilder: {
    addSelect: ReturnType<typeof vi.fn>;
    where: ReturnType<typeof vi.fn>;
    getOne: ReturnType<typeof vi.fn>;
  };
  const secret = 'test-secret-key';

  beforeEach(() => {
    queryBuilder = {
      addSelect: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      getOne: vi.fn().mockResolvedValue(null),
    };
    userRepo = {
      count: vi.fn().mockResolvedValue(0),
      save: vi.fn().mockImplementation((entity) =>
        Promise.resolve({
          user_id: 1,
          createdAt: new Date('2026-01-01T00:00:00Z'),
          ...entity,
        }),
      ),
      findOneBy: vi.fn(),
      update: vi.fn(),
      createQueryBuilder: vi.fn().mockReturnValue(queryBuilder),
    };
    memberRepo = {
      save: vi.fn().mockResolvedValue({ member_id: 10 }),
      findOneBy: vi.fn().mockResolvedValue(null),
    };
    const configService = {
      get: vi.fn().mockReturnValue(secret),
    } as unknown as ConfigService;

    service = new AuthService(userRepo as never, memberRepo as never, configService);
  });

  it('reports uninitialized when no users exist', async () => {
    userRepo.count.mockResolvedValue(0);
    await expect(service.getStatus()).resolves.toEqual({
      initialized: false,
      userCount: 0,
    });
  });

  it('registers first user as Admin by default with hashed password and valid token', async () => {
    const result = await service.register({
      name: 'Alice Admin',
      email: 'alice@library.org',
      password: 'password123',
    });

    expect(result.user.role).toBe(UserRole.ADMIN);
    expect(result.user).not.toHaveProperty('password');
    const savedArg = userRepo.save.mock.calls[0][0] as { password: string };
    expect(savedArg.password).toMatch(/^scrypt:/);

    const verified = verifyAuthToken(result.accessToken, secret);
    expect(verified?.sub).toBe(1);
    expect(verified?.role).toBe(UserRole.ADMIN);
  });

  it('auto-creates a Member record when registering as Member', async () => {
    userRepo.count.mockResolvedValue(1);
    const result = await service.register({
      name: 'Bob Reader',
      email: 'bob@library.org',
      password: 'password123',
      role: UserRole.MEMBER,
      phone: '555-0100',
    });

    expect(result.user.role).toBe(UserRole.MEMBER);
    expect(result.user.memberId).toBe(10);
    expect(memberRepo.save).toHaveBeenCalledOnce();
  });

  it('rejects duplicate email registration', async () => {
    queryBuilder.getOne.mockResolvedValue({ user_id: 2 });
    await expect(
      service.register({
        name: 'Dup',
        email: 'dup@library.org',
        password: 'password123',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs in valid user and rejects wrong password', async () => {
    queryBuilder.getOne.mockResolvedValue({
      user_id: 5,
      name: 'Lib Staff',
      email: 'staff@library.org',
      role: UserRole.LIBRARIAN,
      password: hashPassword('secret123'),
      createdAt: new Date(),
    });

    const ok = await service.login({ email: 'staff@library.org', password: 'secret123' });
    expect(ok.user.role).toBe(UserRole.LIBRARIAN);
    expect(verifyAuthToken(ok.accessToken, secret)?.role).toBe(UserRole.LIBRARIAN);

    await expect(
      service.login({ email: 'staff@library.org', password: 'wrongpass' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
