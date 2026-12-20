import { IsEmail, IsIn, IsOptional, IsString, Length, Matches, MinLength, ValidateIf } from 'class-validator';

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

  @IsOptional()
  @IsIn(['CLIENT', 'AGENT'], { message: 'Role de compte invalide.' })
  role?: 'CLIENT' | 'AGENT';

  @ValidateIf((dto) => dto.role === 'AGENT')
  @IsString({ message: 'Choisissez la station de votre compte agent.' })
  stationId?: string;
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
  @IsString()
  preferredProductId?: string;
}
