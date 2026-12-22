import { IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength, MinLength } from 'class-validator';
import { VEHICLE_TYPES } from '../common/vehicles';

const PHONE_REGEX = /^\+?[0-9]{8,15}$/;

export class RegisterDto {
  @IsString()
  @Matches(PHONE_REGEX, { message: 'Numero de telephone invalide.' })
  phone: string;

  @IsString()
  @MinLength(2, { message: 'Le nom est trop court.' })
  fullName: string;

  @IsOptional()
  @IsString()
  @MinLength(6, { message: 'Le mot de passe doit contenir au moins 6 caracteres.' })
  password?: string;

  /**
   * L'inscription publique ne cree que des comptes clients. Le role est
   * accepte pour renvoyer un refus explicite aux anciennes applications qui
   * tentaient de creer un compte agent.
   */
  @IsOptional()
  @IsString()
  role?: string;

  @IsOptional()
  @IsIn(VEHICLE_TYPES as unknown as string[], { message: "Type d'engin invalide." })
  vehicleType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80, { message: 'La description de l\'engin est limitee a 80 caracteres.' })
  vehicleLabel?: string;
}

export class LoginDto {
  @IsString()
  phone: string;

  @IsString()
  password: string;
}

export class OtpRequestDto {
  @IsString()
  @Matches(PHONE_REGEX, { message: 'Numero de telephone invalide.' })
  phone: string;
}

export class OtpVerifyDto {
  @IsString()
  phone: string;

  @IsString()
  @Length(6, 6, { message: 'Le code OTP contient 6 chiffres.' })
  code: string;
}

export class RefreshDto {
  @IsString()
  refreshToken: string;
}

export class UpdateMeDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Adresse email invalide.' })
  email?: string;

  @IsOptional()
  @IsString()
  vehicle?: string;

  @IsOptional()
  @IsIn(VEHICLE_TYPES as unknown as string[], { message: "Type d'engin invalide." })
  vehicleType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80, { message: 'La description de l\'engin est limitee a 80 caracteres.' })
  vehicleLabel?: string;

  @IsOptional()
  @IsString()
  preferredProductId?: string;
}
