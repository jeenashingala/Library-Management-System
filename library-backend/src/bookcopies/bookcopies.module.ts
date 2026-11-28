import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BookcopiesService } from './bookcopies.service.js';
import { BookcopiesController } from './bookcopies.controller.js';
import { Bookcopy } from './entities/bookcopy.entity.js';

@Module({
  imports:[TypeOrmModule.forFeature([Bookcopy])],
  controllers: [BookcopiesController],
  providers: [BookcopiesService],
})
export class BookcopiesModule {}
