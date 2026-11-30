import { Entity, Column, PrimaryGeneratedColumn } from "typeorm";

@Entity('authors')
export class Author {
    @PrimaryGeneratedColumn()
    authorId: number;

    @Column({length:100})
    authorName: string;
}
