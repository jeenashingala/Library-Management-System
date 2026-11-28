import { UserRole } from '../entities/user.entity.js';

export class CreateUserDto {
  name: string;
  email: string;
  password: string;
  role: UserRole;
}
