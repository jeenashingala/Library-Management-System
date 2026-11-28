import { Entity, Column, PrimaryGeneratedColumn, ManyToOne, JoinColumn } from "typeorm";
import { Author } from "../../authors/entities/author.entity.js";
import { Category } from "../../categories/entities/category.entity.js";
@Entity('BOOKS')
export class Book {
    @PrimaryGeneratedColumn()
  bookId: number;

  @Column({ length: 100, unique: true, nullable: true })
  isbn: string;

  @Column({ length: 200 })
  title: string;

  @Column({ nullable: true })
  authorId: number;

  @Column({ nullable: true })
  categoryId: number;

  @Column({ length: 100, nullable: true })
  publisher: string;

  @Column({ type: 'year', nullable: true })
  publicationYear: number;

  @Column({ type: 'text', nullable: true })
  description: string;

  @ManyToOne(() => Author, { onDelete: 'SET NULL', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'authorId' })
  author: Author;

  @ManyToOne(() => Category, { onDelete: 'SET NULL', onUpdate: 'CASCADE' })
  @JoinColumn({ name: 'categoryId' })
  category: Category;
}
