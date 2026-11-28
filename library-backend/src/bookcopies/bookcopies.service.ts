import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateBookcopyDto } from './dto/create-bookcopy.dto.js';
import { UpdateBookcopyDto } from './dto/update-bookcopy.dto.js';
import { Bookcopy } from './entities/bookcopy.entity.js';
@Injectable()
export class BookcopiesService {
  constructor(
    @InjectRepository(Bookcopy)
    private bookcopyRepo: Repository<Bookcopy>,
  ){}
  create(createBookcopyDto: CreateBookcopyDto) {
    return this.bookcopyRepo.save(createBookcopyDto);
  }

  findAll() {
    return this.bookcopyRepo.find({ relations: { book: true } });
  }

  findOne(id: number) {
    return this.bookcopyRepo.findOne({
      where: { CopyId: id },
      relations: { book: true },
    });
  }

  update(id: number, updateBookcopyDto: UpdateBookcopyDto) {
    return this.bookcopyRepo.update({ CopyId: id }, updateBookcopyDto);
  }

  remove(id: number) {
    return this.bookcopyRepo.delete({ CopyId: id });
  }
}
