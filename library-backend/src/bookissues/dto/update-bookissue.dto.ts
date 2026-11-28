import { PartialType } from '@nestjs/mapped-types';
import { CreateBookissueDto } from './create-bookissue.dto.js';

export class UpdateBookissueDto extends PartialType(CreateBookissueDto) {}
