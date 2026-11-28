import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CreateAuthorDto } from './dto/create-author.dto.js';
import { UpdateAuthorDto } from './dto/update-author.dto.js';
import { Author } from './entities/author.entity.js';

@Injectable()
export class AuthorsService {
  constructor(
    @InjectRepository(Author)
    private authorRepo: Repository<Author>,
  ){}
  create(createAuthorDto: CreateAuthorDto) {
    return this.authorRepo.save(createAuthorDto);
  }

  findAll() {
    return this.authorRepo.find();
  }

  findOne(id: number) {
    return this.authorRepo.findOneBy({ authorId: id });
  }

  update(id: number, updateAuthorDto: UpdateAuthorDto) {
    return this.authorRepo.update({ authorId: id }, updateAuthorDto);
  }

  remove(id: number) {
    return this.authorRepo.delete({ authorId: id });
  }
}
