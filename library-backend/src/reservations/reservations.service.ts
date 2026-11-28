import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Reservation, ReservationStatus } from './entities/reservation.entity.js';
import { Member } from '../members/entities/member.entity.js';
import { CreateReservationDto } from './dto/create-reservation.dto.js';
import { UpdateReservationDto } from './dto/update-reservation.dto.js';
import { UserRole } from '../users/entities/user.entity.js';
import type { AuthTokenPayload } from '../auth/token.util.js';

@Injectable()
export class ReservationsService {
  constructor(
    @InjectRepository(Reservation)
    private reservationRepo: Repository<Reservation>,
    @InjectRepository(Member)
    private memberRepo: Repository<Member>,
  ) {}

  async create(createReservationDto: CreateReservationDto, user?: AuthTokenPayload) {
    if (user?.role === UserRole.MEMBER) {
      const member = await this.memberRepo.findOneBy({ user_id: user.sub });
      if (!member) {
        throw new BadRequestException(
          'Your account does not have an active library member profile.',
        );
      }
      return this.reservationRepo.save({
        BookId: createReservationDto.BookId,
        MemberId: member.member_id,
        Status: ReservationStatus.PENDING,
      });
    }

    return this.reservationRepo.save(createReservationDto);
  }

  findAll(user?: AuthTokenPayload) {
    if (user?.role === UserRole.MEMBER) {
      return this.reservationRepo.find({
        where: { member: { user_id: user.sub } },
        relations: { book: true, member: { user: true } },
      });
    }

    return this.reservationRepo.find({ relations: { book: true, member: { user: true } } });
  }

  findOne(id: number) {
    return this.reservationRepo.findOne({
      where: { ReservationId: id },
      relations: { book: true, member: { user: true } },
    });
  }

  async update(
    id: number,
    updateReservationDto: UpdateReservationDto,
    user?: AuthTokenPayload,
  ) {
    if (user?.role === UserRole.MEMBER) {
      const existing = await this.reservationRepo.findOne({
        where: { ReservationId: id },
        relations: { member: true },
      });
      if (!existing) {
        throw new NotFoundException('Reservation not found');
      }
      if (existing.member?.user_id !== user.sub) {
        throw new ForbiddenException('You can only cancel your own reservations');
      }
      if (updateReservationDto.Status !== ReservationStatus.CANCELLED) {
        throw new ForbiddenException('Members can only cancel their reservations');
      }
      return this.reservationRepo.update(
        { ReservationId: id },
        { Status: ReservationStatus.CANCELLED },
      );
    }

    return this.reservationRepo.update({ ReservationId: id }, updateReservationDto);
  }

  remove(id: number) {
    return this.reservationRepo.delete({ ReservationId: id });
  }
}
