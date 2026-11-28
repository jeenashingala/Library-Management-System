import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User, UserRole } from '../users/entities/user.entity.js';
import { Member, MemberStatus } from '../members/entities/member.entity.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';
import { hashPassword, isHashedPassword, verifyPassword } from './password.util.js';
import { signAuthToken } from './token.util.js';

function formatISODate(date: Date): string {
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60 * 1000);
  return local.toISOString().slice(0, 10);
}

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    @InjectRepository(Member)
    private readonly memberRepo: Repository<Member>,
    private readonly configService: ConfigService,
  ) {}

  private getJwtSecret(): string {
    return (
      this.configService.get<string>('JWT_SECRET') || 'libraryms-dev-secret-key-change-me'
    );
  }

  private sanitizeUser(user: User, memberId: number | null = null) {
    return {
      user_id: user.user_id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
      memberId,
    };
  }

  async getStatus() {
    const userCount = await this.userRepo.count();
    return {
      initialized: userCount > 0,
      userCount,
    };
  }

  async register(dto: RegisterDto) {
    const name = dto.name?.trim();
    const email = dto.email?.trim().toLowerCase();
    const password = dto.password;

    if (!name) {
      throw new BadRequestException('Full name is required');
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException('A valid email address is required');
    }
    if (!password || password.length < 6) {
      throw new BadRequestException('Password must be at least 6 characters long');
    }

    const existingUser = await this.userRepo
      .createQueryBuilder('user')
      .where('LOWER(user.email) = :email', { email })
      .getOne();

    if (existingUser) {
      throw new ConflictException('An account with this email already exists');
    }

    const userCount = await this.userRepo.count();
    const validRoles = Object.values(UserRole);
    let resolvedRole = userCount === 0 ? UserRole.ADMIN : UserRole.MEMBER;

    if (dto.role !== undefined) {
      if (!validRoles.includes(dto.role)) {
        throw new BadRequestException(
          `Invalid role. Allowed roles: ${validRoles.join(', ')}`,
        );
      }
      resolvedRole = dto.role;
    }

    const savedUser = await this.userRepo.save({
      name,
      email,
      password: hashPassword(password),
      role: resolvedRole,
    });

    let memberId: number | null = null;
    if (resolvedRole === UserRole.MEMBER) {
      const today = new Date();
      const expiry = new Date(today);
      expiry.setFullYear(expiry.getFullYear() + 1);

      const savedMember = await this.memberRepo.save({
        user_id: savedUser.user_id,
        phone: dto.phone?.trim() || undefined,
        address: dto.address?.trim() || undefined,
        membershipDate: formatISODate(today),
        membershipExpiry: formatISODate(expiry),
        status: MemberStatus.ACTIVE,
      });
      memberId = savedMember.member_id;
    }

    const accessToken = signAuthToken(
      {
        sub: savedUser.user_id,
        email: savedUser.email,
        role: savedUser.role,
        name: savedUser.name,
      },
      this.getJwtSecret(),
    );

    return {
      accessToken,
      user: this.sanitizeUser(savedUser, memberId),
    };
  }

  async login(dto: LoginDto) {
    const email = dto.email?.trim().toLowerCase();
    const password = dto.password;

    if (!email || !password) {
      throw new BadRequestException('Email and password are required');
    }

    const user = await this.userRepo
      .createQueryBuilder('user')
      .addSelect('user.password')
      .where('LOWER(user.email) = :email', { email })
      .getOne();

    if (!user || !verifyPassword(password, user.password)) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // Transparently upgrade legacy plain-text passwords on successful login
    if (!isHashedPassword(user.password)) {
      await this.userRepo.update(
        { user_id: user.user_id },
        { password: hashPassword(password) },
      );
    }

    const member = await this.memberRepo.findOneBy({ user_id: user.user_id });
    const accessToken = signAuthToken(
      {
        sub: user.user_id,
        email: user.email,
        role: user.role,
        name: user.name,
      },
      this.getJwtSecret(),
    );

    return {
      accessToken,
      user: this.sanitizeUser(user, member?.member_id ?? null),
    };
  }

  async getProfile(userId: number) {
    const user = await this.userRepo.findOneBy({ user_id: userId });
    if (!user) {
      throw new UnauthorizedException('User account no longer exists');
    }
    const member = await this.memberRepo.findOneBy({ user_id: user.user_id });
    return this.sanitizeUser(user, member?.member_id ?? null);
  }
}
