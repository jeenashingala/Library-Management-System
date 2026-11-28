import { Controller, Get, Post, Body, Patch, Param, Delete } from '@nestjs/common';
import { BookcopiesService } from './bookcopies.service.js';
import { CreateBookcopyDto } from './dto/create-bookcopy.dto.js';
import { UpdateBookcopyDto } from './dto/update-bookcopy.dto.js';
import { Roles } from '../auth/decorators.js';
import { UserRole } from '../users/entities/user.entity.js';

@Controller('bookcopies')
export class BookcopiesController {
  constructor(private readonly bookcopiesService: BookcopiesService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  create(@Body() createBookcopyDto: CreateBookcopyDto) {
    return this.bookcopiesService.create(createBookcopyDto);
  }

  @Get()
  findAll() {
    return this.bookcopiesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bookcopiesService.findOne(+id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  update(@Param('id') id: string, @Body() updateBookcopyDto: UpdateBookcopyDto) {
    return this.bookcopiesService.update(+id, updateBookcopyDto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  remove(@Param('id') id: string) {
    return this.bookcopiesService.remove(+id);
  }
}
