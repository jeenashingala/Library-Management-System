import { Module } from '@nestjs/common';
import { MembersService } from './members.service.js';
import { MembersController } from './members.controller.js';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Member } from './entities/member.entity.js';

@Module({
  imports:[TypeOrmModule.forFeature([Member])],
  controllers: [MembersController],
  providers: [MembersService],
})
export class MembersModule {}
