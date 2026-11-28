import { Test, TestingModule } from '@nestjs/testing';
import { BookcopiesController } from './bookcopies.controller.js';
import { BookcopiesService } from './bookcopies.service.js';

describe('BookcopiesController', () => {
  let controller: BookcopiesController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [BookcopiesController],
      providers: [BookcopiesService],
    }).compile();

    controller = module.get<BookcopiesController>(BookcopiesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
