import { IsInt, IsString, Matches, Min } from 'class-validator';

export class RefundRequestDto {
  @IsInt({ message: 'Le montant doit etre un entier en francs CFA.' })
  @Min(500, { message: 'Le montant minimum est de 500 FCFA.' })
  amount: number;

  @IsString()
  @Matches(/^\+?[0-9]{8,15}$/, { message: 'Numero Mobile Money invalide.' })
  phoneNumber: string;
}
