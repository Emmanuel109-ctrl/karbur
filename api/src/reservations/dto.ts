import { IsIn, IsISO8601, IsNotEmpty, IsNumber, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { VEHICLE_TYPES } from '../common/vehicles';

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

  @IsOptional()
  @IsIn(VEHICLE_TYPES as unknown as string[], { message: "Type d'engin invalide." })
  vehicleType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80, { message: "La description de l'engin est limitee a 80 caracteres." })
  vehicleLabel?: string;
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
