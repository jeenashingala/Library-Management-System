import { IssueStatus } from "../entities/bookissue.entity.js";
export class CreateBookissueDto {
    CopyId: number;
  MemberId: number;
  IssueDate: string;
  DueDate: string;
  ReturnDate?: string;
  Status?: IssueStatus;
}
