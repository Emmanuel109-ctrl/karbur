import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { VEHICLE_TYPES } from '../common/vehicles';

export class StationCreateDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsOptional()
  @IsString()
  brand?: string;

  @IsString()
  @IsNotEmpty()
  address: string;

  @IsString()
  @IsNotEmpty()
  city: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude: number;

  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude: number;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  openingHours?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  services?: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  /** Taux de commission Karbur en pourcentage (0 a 50), fixe par le super administrateur. */
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(50)
  commissionRate?: number;
}

export class StationUpdateDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  name?: string;

  @IsOptional()
  @IsString()
  brand?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  address?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  city?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsNumber()
  @Min(-90)
  @Max(90)
  latitude?: number;

  @IsOptional()
  @IsNumber()
  @Min(-180)
  @Max(180)
  longitude?: number;

  @IsOptional()
  @IsString()
  phone?: string;

  @IsOptional()
  @IsString()
  openingHours?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  services?: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  /** Taux de commission Karbur en pourcentage (0 a 50), reserve au super administrateur. */
  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(50)
  commissionRate?: number;
}

export class AgentCreateDto {
  @IsString()
  @Matches(/^\+?[0-9]{8,15}$/, { message: 'Numero de telephone invalide.' })
  phone: string;

  @IsString()
  @MinLength(2)
  fullName: string;

  @IsString()
  @IsNotEmpty()
  stationId: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;
}

export class UpdateRefundRequestDto {
  @IsIn(['PROCESSED', 'REJECTED'])
  status: 'PROCESSED' | 'REJECTED';

  @IsOptional()
  @IsString()
  comment?: string;
}

/**
 * Creation d'un compte par le super administrateur :
 * - CLIENT : compte client classique (portefeuille vide) ;
 * - STATION_ADMIN : administrateur rattache a une station, qui ne voit que
 *   l'activite de cette station dans le tableau de bord.
 */
export class UserCreateDto {
  @IsString()
  @Matches(/^\+?[0-9]{8,15}$/, { message: 'Numero de telephone invalide.' })
  phone: string;

  @IsString()
  @MinLength(2)
  fullName: string;

  @IsIn(['CLIENT', 'STATION_ADMIN'])
  role: 'CLIENT' | 'STATION_ADMIN';

  @IsOptional()
  @IsString()
  stationId?: string;

  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email?: string;

  @IsOptional()
  @IsIn(VEHICLE_TYPES as unknown as string[], { message: "Type d'engin invalide." })
  vehicleType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80, { message: "La description de l'engin est limitee a 80 caracteres." })
  vehicleLabel?: string;
}

export class UserUpdateDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Adresse e-mail invalide.' })
  email?: string;

  @IsOptional()
  @IsIn(VEHICLE_TYPES as unknown as string[], { message: "Type d'engin invalide." })
  vehicleType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80, { message: "La description de l'engin est limitee a 80 caracteres." })
  vehicleLabel?: string;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsString()
  @MinLength(6)
  password?: string;

  @IsOptional()
  @IsString()
  stationId?: string;
}
