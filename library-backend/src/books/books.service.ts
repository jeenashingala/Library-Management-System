import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateBookDto } from './dto/create-book.dto.js';
import { UpdateBookDto } from './dto/update-book.dto.js';
import { Book } from './entities/book.entity.js';

@Injectable()
export class BooksService {
  constructor(
    @InjectRepository(Book)
    private bookRepo: Repository<Book>,
  ) {}

  create(createBookDto: CreateBookDto) {
    return this.bookRepo.save(createBookDto);
  }

  findAll() {
    return this.bookRepo.find({ relations: { author: true, category: true } });
  }

  findOne(id: number) {
    return this.bookRepo.findOne({
      where: { bookId: id },
      relations: { author: true, category: true },
    });
  }

  update(id: number, updateBookDto: UpdateBookDto) {
    return this.bookRepo.update({ bookId: id }, updateBookDto);
  }

  remove(id: number) {
    return this.bookRepo.delete({ bookId: id });
  }
}
