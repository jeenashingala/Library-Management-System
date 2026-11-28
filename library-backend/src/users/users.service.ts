import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { User } from './entities/user.entity.js';
import { hashPassword, isHashedPassword } from '../auth/password.util.js';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private userRepo: Repository<User>,
  ) {}

  private sanitize(user: User) {
    return {
      user_id: user.user_id,
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    };
  }

  async create(createUserDto: CreateUserDto) {
    const email = createUserDto.email?.trim().toLowerCase();
    if (!createUserDto.password || createUserDto.password.length < 6) {
      throw new BadRequestException('Password must be at least 6 characters long');
    }

    if (email) {
      const existing = await this.userRepo
        .createQueryBuilder('user')
        .where('LOWER(user.email) = :email', { email })
        .getOne();
      if (existing) {
        throw new ConflictException('A user with this email already exists');
      }
    }

    const saved = await this.userRepo.save({
      name: createUserDto.name.trim(),
      email,
      role: createUserDto.role,
      password: isHashedPassword(createUserDto.password)
        ? createUserDto.password
        : hashPassword(createUserDto.password),
    });

    return this.sanitize(saved);
  }

  findAll() {
    return this.userRepo.find();
  }

  findOne(id: number) {
    return this.userRepo.findOneBy({ user_id: id });
  }

  async update(id: number, updateUserDto: UpdateUserDto) {
    const payload: Partial<User> = {};
    if (updateUserDto.name !== undefined) {
      payload.name = updateUserDto.name.trim();
    }
    if (updateUserDto.email !== undefined) {
      payload.email = updateUserDto.email.trim().toLowerCase();
    }
    if (updateUserDto.role !== undefined) {
      payload.role = updateUserDto.role;
    }
    if (updateUserDto.password) {
      if (updateUserDto.password.length < 6) {
        throw new BadRequestException('Password must be at least 6 characters long');
      }
      payload.password = isHashedPassword(updateUserDto.password)
        ? updateUserDto.password
        : hashPassword(updateUserDto.password);
    }

    return this.userRepo.update({ user_id: id }, payload);
  }

  remove(id: number) {
    return this.userRepo.delete({ user_id: id });
  }
}
