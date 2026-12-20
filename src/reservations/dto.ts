import { IsISO8601, IsNotEmpty, IsNumber, IsOptional, IsString, Max, Min } from 'class-validator';

export class CreateReservationDto {
  @IsString()
  @IsNotEmpty()
  stationId: string;

  @IsString()
  @IsNotEmpty()
  productId: string;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'La quantite doit etre un nombre.' })
  @Min(1, { message: 'La quantite minimum est de 1 litre.' })
  @Max(200, { message: 'La quantite maximum est de 200 litres.' })
  quantityLiters: number;

  @IsISO8601({}, { message: "L'heure d'arrivee doit etre une date ISO 8601." })
  pickupAt: string;
}

export class CancelReservationDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

export class ValidateReservationDto {
  @IsString()
  @IsNotEmpty()
  qrToken: string;
}
