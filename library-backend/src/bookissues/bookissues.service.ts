import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateBookissueDto } from './dto/create-bookissue.dto.js';
import { UpdateBookissueDto } from './dto/update-bookissue.dto.js';
import { Bookissue, IssueStatus } from './entities/bookissue.entity.js';
import { Bookcopy, CopyStatus } from '../bookcopies/entities/bookcopy.entity.js';
import { UserRole } from '../users/entities/user.entity.js';
import type { AuthTokenPayload } from '../auth/token.util.js';

@Injectable()
export class BookissuesService {
  constructor(
    @InjectRepository(Bookissue)
    private bookissueRepo: Repository<Bookissue>,
    @InjectRepository(Bookcopy)
    private bookcopyRepo: Repository<Bookcopy>,
  ) {}

  async create(createBookissueDto: CreateBookissueDto) {
    const copy = await this.bookcopyRepo.findOneBy({ CopyId: createBookissueDto.CopyId });
    if (!copy || copy.Status !== CopyStatus.AVAILABLE) {
      throw new BadRequestException('Book copy is not available for issue');
    }

    const issue = await this.bookissueRepo.save(createBookissueDto);
    await this.bookcopyRepo.update({ CopyId: createBookissueDto.CopyId }, { Status: CopyStatus.ISSUED });
    return issue;
  }

  findAll(user?: AuthTokenPayload) {
    if (user?.role === UserRole.MEMBER) {
      return this.bookissueRepo.find({
        where: { member: { user_id: user.sub } },
        relations: {
          copy: { book: true },
          member: { user: true },
        },
      });
    }

    return this.bookissueRepo.find({
      relations: {
        copy: { book: true },
        member: { user: true },
      },
    });
  }

  findOne(id: number) {
    return this.bookissueRepo.findOne({
      where: { IssueId: id },
      relations: {
        copy: { book: true },
        member: { user: true },
      },
    });
  }

  async update(id: number, updateBookissueDto: UpdateBookissueDto) {
    const existing = await this.bookissueRepo.findOneBy({ IssueId: id });
    const result = await this.bookissueRepo.update({ IssueId: id }, updateBookissueDto);

    if (existing && (updateBookissueDto.Status === IssueStatus.RETURNED || updateBookissueDto.ReturnDate)) {
      await this.bookcopyRepo.update({ CopyId: existing.CopyId }, { Status: CopyStatus.AVAILABLE });
    }

    return result;
  }

  remove(id: number) {
    return this.bookissueRepo.delete({ IssueId: id });
  }
}
