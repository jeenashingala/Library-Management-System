import type { UserRole } from '../../users/entities/user.entity.js';

export class RegisterDto {
  name: string;
  email: string;
  password: string;
  role?: UserRole;
  phone?: string;
  address?: string;
}
