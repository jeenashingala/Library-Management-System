import { Injectable } from '@nestjs/common';
import { CreateMemberDto } from './dto/create-member.dto.js';
import { UpdateMemberDto } from './dto/update-member.dto.js';
import { InjectRepository } from '@nestjs/typeorm';
import { Member } from './entities/member.entity.js';
import { Repository } from 'typeorm';

@Injectable()
export class MembersService {
  constructor(
    @InjectRepository(Member)
    private memberRepo: Repository<Member>,
  ){}
  create(createMemberDto: CreateMemberDto) {
    return this.memberRepo.save(createMemberDto);
  }

  findAll() {
    return this.memberRepo.find({ relations: { user: true } });
  }

  findOne(id: number) {
    return this.memberRepo.findOne({
      where: { member_id: id },
      relations: { user: true },
    });
  }

  update(id: number, updateMemberDto: UpdateMemberDto) {
    return this.memberRepo.update({ member_id: id }, updateMemberDto);
  }

  remove(id: number) {
    return this.memberRepo.delete({ member_id: id });
  }
}
