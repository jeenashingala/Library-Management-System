import { Entity, Column, PrimaryGeneratedColumn, CreateDateColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Book } from '../../books/entities/book.entity.js';
import { Member } from '../../members/entities/member.entity.js';
export enum ReservationStatus {
  PENDING = 'Pending',
  APPROVED = 'Approved',
  CANCELLED = 'Cancelled',
  COMPLETED = 'Completed',
}

@Entity('reservations')
export class Reservation {
  @PrimaryGeneratedColumn()
  ReservationId: number;

  @Column()
  BookId: number;

  @Column()
  MemberId: number;

  @CreateDateColumn({ name: 'ReservationDate' })
  ReservationDate: Date;

  @Column({
    type: 'enum',
    enum: ReservationStatus,
    default: ReservationStatus.PENDING,
  })
  Status: ReservationStatus;

  @ManyToOne(() => Book, { onDelete: 'CASCADE', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'BookId' })
  book: Book;

  @ManyToOne(() => Member, { onDelete: 'CASCADE', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'MemberId' })
  member: Member;
}