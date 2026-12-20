import { Body, Controller, Get, Headers, HttpCode, Param, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../common/decorators';
import { ReservationsService } from './reservations.service';
import { CancelReservationDto, CreateReservationDto, ValidateReservationDto } from './dto';

@Controller('reservations')
export class ReservationsController {
  constructor(private readonly reservations: ReservationsService) {}

  @Get()
  list(@CurrentUser() user: any, @Query() query: any) {
    return this.reservations.list(user, query);
  }

  @Post()
  create(
    @CurrentUser() user: any,
    @Body() dto: CreateReservationDto,
    @Headers('idempotency-key') idempotencyKey?: string,
  ) {
    return this.reservations.create(user, dto, idempotencyKey);
  }

  @Get(':reservationId')
  getOne(@CurrentUser() user: any, @Param('reservationId') reservationId: string) {
    return this.reservations.getOne(user, reservationId);
  }

  @Post(':reservationId/cancel')
  @HttpCode(200)
  cancel(
    @CurrentUser() user: any,
    @Param('reservationId') reservationId: string,
    @Body() dto: CancelReservationDto,
  ) {
    return this.reservations.cancel(user, reservationId, dto?.reason);
  }

  @Roles('AGENT', 'ADMIN')
  @Post(':reservationId/validate')
  @HttpCode(200)
  validate(
    @CurrentUser() user: any,
    @Param('reservationId') reservationId: string,
    @Body() dto: ValidateReservationDto,
  ) {
    return this.reservations.validate(user, reservationId, dto);
  }

  @Get(':reservationId/qr')
  getQr(@CurrentUser() user: any, @Param('reservationId') reservationId: string) {
    return this.reservations.getQr(user, reservationId);
  }
}
