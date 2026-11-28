import { Test, TestingModule } from '@nestjs/testing';
import { BookissuesController } from './bookissues.controller.js';
import { BookissuesService } from './bookissues.service.js';

describe('BookissuesController', () => {
  let controller: BookissuesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BookissuesController],
      providers: [BookissuesService],
    }).compile();

    controller = module.get<BookissuesController>(BookissuesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
