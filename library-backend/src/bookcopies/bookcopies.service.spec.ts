import { Test, TestingModule } from '@nestjs/testing';
import { BookcopiesService } from './bookcopies.service.js';

describe('BookcopiesService', () => {
  let service: BookcopiesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [BookcopiesService],
    }).compile();

    service = module.get<BookcopiesService>(BookcopiesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
