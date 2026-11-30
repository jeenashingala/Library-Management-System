import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Book } from '../../books/entities/book.entity.js';
export enum CopyStatus {
  AVAILABLE = 'Available',
  ISSUED = 'Issued',
  DAMAGED = 'Damaged',
  LOST = 'Lost',
}

@Entity('bookcopies')
export class Bookcopy {
  @PrimaryGeneratedColumn()
  CopyId: number;

  @Column()
  bookId: number;

  @Column({ length: 50, unique: true })
  AccessionNumber: string;

  @Column({
    type: 'enum',
    enum: CopyStatus,
    default: CopyStatus.AVAILABLE,
  })
  Status: CopyStatus;

  @ManyToOne(() => Book, { onDelete: 'CASCADE', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'bookId' })
  book: Book;
}