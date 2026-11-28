import { PartialType } from '@nestjs/mapped-types';
import { CreateBookcopyDto } from './create-bookcopy.dto.js';

export class UpdateBookcopyDto extends PartialType(CreateBookcopyDto) {}
