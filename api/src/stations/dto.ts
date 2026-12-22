import { IsBoolean, IsInt, IsNumber, IsOptional, Min } from 'class-validator';

export class AvailabilityUpdateDto {
  @IsOptional()
  @IsInt()
  @Min(0)
  price?: number;

  @IsBoolean()
  available: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  availableLiters?: number;
}
