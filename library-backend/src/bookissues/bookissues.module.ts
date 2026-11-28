import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookissuesService } from './bookissues.service.js';
import { BookissuesController
  
 } from './bookissues.controller.js';
import { Bookissue } from './entities/bookissue.entity.js';
import { Bookcopy } from '../bookcopies/entities/bookcopy.entity.js';
@Module({
  imports: [TypeOrmModule.forFeature([Bookissue, Bookcopy])],
  controllers: [BookissuesController],
  providers: [BookissuesService],
})
export class BookissuesModule {}