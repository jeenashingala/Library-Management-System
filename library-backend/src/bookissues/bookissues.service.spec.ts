import { Test, TestingModule } from '@nestjs/testing';
import { BookissuesService } from './bookissues.service.js';

describe('BookissuesService', () => {
  let service: BookissuesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [BookissuesService],
    }).compile();

    service = module.get<BookissuesService>(BookissuesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
