import { Entity, Column, PrimaryGeneratedColumn } from "typeorm";

@Entity('AUTHORS')
export class Author {
    @PrimaryGeneratedColumn()
    authorId: number;

    @Column({length:100})
    authorName: string;
}
