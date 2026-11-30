import { Entity, Column, PrimaryGeneratedColumn, OneToOne, JoinColumn } from "typeorm";
import { User } from "../../users/entities/user.entity.js";
export enum MemberStatus{
    ACTIVE = 'Active',
    INACTIVE = 'Inactive',
}

@Entity('members')
export class Member {
    @PrimaryGeneratedColumn()
    member_id: number;

    @Column({unique:true})
    user_id: number;

    @Column({length: 15, nullable:true})
    phone: string;

    @Column({length:255, nullable:true})
    address: string;

    @Column({type:'date', nullable:true})
    membershipDate: string;


    @Column({type:'date', nullable:true})
    membershipExpiry: string;

    @Column({
        type:'enum',
        enum:MemberStatus,
        default: MemberStatus.ACTIVE,
    })
    status: MemberStatus;

    @OneToOne(()=>User, {onDelete:'CASCADE', onUpdate:'CASCADE'})
    @JoinColumn({name:'user_id'})
    user:User;
}
