import { MemberStatus } from "../entities/member.entity.js";

export class CreateMemberDto {
    user_id: number;
    phone?:string;
    address?:string;
    membershipDate?:string;
    membershipExpiry?:string;
    status?:MemberStatus;
}
