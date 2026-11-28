import { Controller, Get, Post, Body, Patch, Param, Delete, Req } from '@nestjs/common';
import { BookissuesService } from './bookissues.service.js';
import { CreateBookissueDto } from './dto/create-bookissue.dto.js';
import { UpdateBookissueDto } from './dto/update-bookissue.dto.js';
import { Roles } from '../auth/decorators.js';
import { UserRole } from '../users/entities/user.entity.js';
import type { AuthenticatedRequest } from '../auth/auth.guard.js';

@Controller('bookissues')
export class BookissuesController {
  constructor(private readonly bookissuesService: BookissuesService) {}

  @Post()
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  create(@Body() createBookissueDto: CreateBookissueDto) {
    return this.bookissuesService.create(createBookissueDto);
  }

  @Get()
  findAll(@Req() req: AuthenticatedRequest) {
    return this.bookissuesService.findAll(req.user);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.bookissuesService.findOne(+id);
  }

  @Patch(':id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  update(@Param('id') id: string, @Body() updateBookissueDto: UpdateBookissueDto) {
    return this.bookissuesService.update(+id, updateBookissueDto);
  }

  @Delete(':id')
  @Roles(UserRole.ADMIN, UserRole.LIBRARIAN)
  remove(@Param('id') id: string) {
    return this.bookissuesService.remove(+id);
  }
}
