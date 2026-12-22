import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Matches } from 'class-validator';

export class CreatePaymentDto {
  @IsString()
  @IsNotEmpty()
  reservationId: string;

  @IsString()
  @Matches(/^\+?[0-9]{8,15}$/, { message: 'Numero Mobile Money invalide.' })
  phoneNumber: string;

  @IsIn(['MOCK', 'MTN_MOMO', 'ORANGE_MONEY'], { message: 'Fournisseur de paiement non pris en charge.' })
  provider: string;
}

export class PaymentWebhookDto {
  @IsString()
  @IsNotEmpty()
  providerRef: string;

  @IsIn(['PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED'])
  status: string;

  @IsInt()
  amount: number;

  @IsOptional()
  @IsString()
  reservationId?: string;
}
