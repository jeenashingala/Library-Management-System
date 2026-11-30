import { Entity, Column, PrimaryGeneratedColumn } from "typeorm";
@Entity('categories')
export class Category {
    @PrimaryGeneratedColumn()
    categoryId: number;

    @Column({length: 100})
    categoryName: string;

    @Column({type:'text', nullable: true})
    description: string;
}
