import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Bookcopy } from '../../bookcopies/entities/bookcopy.entity.js';
import { Member } from '../../members/entities/member.entity.js';
export enum IssueStatus {
  ISSUED = 'Issued',
  RETURNED = 'Returned',
  OVERDUE = 'Overdue',
}

@Entity('BookIssues')
export class Bookissue {
  @PrimaryGeneratedColumn()
  IssueId: number;

  @Column()
  CopyId: number;

  @Column()
  MemberId: number;

  @Column({ type: 'date' })
  IssueDate: string;

  @Column({ type: 'date' })
  DueDate: string;

  @Column({ type: 'date', nullable: true })
  ReturnDate: string;

  @Column({
    type: 'enum',
    enum: IssueStatus,
    default: IssueStatus.ISSUED,
  })
  Status: IssueStatus;

  @ManyToOne(() => Bookcopy, { onDelete: 'RESTRICT', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'CopyId' })
  copy: Bookcopy;

  @ManyToOne(() => Member, { onDelete: 'RESTRICT', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'MemberId' })
  member: Member;
}