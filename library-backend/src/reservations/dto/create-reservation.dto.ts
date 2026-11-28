import { ReservationStatus } from "../entities/reservation.entity.js";
export class CreateReservationDto {
  BookId: number;
  MemberId: number;
  Status?: ReservationStatus;
}