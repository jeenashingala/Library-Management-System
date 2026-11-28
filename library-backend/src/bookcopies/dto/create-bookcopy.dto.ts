import { CopyStatus } from "../entities/bookcopy.entity.js";
export class CreateBookcopyDto {
    bookId: number;
  AccessionNumber: string;
  Status?: CopyStatus;
}
