import { IsString, IsNumber, IsOptional, Min } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreatePaymentDto {
  @IsString()
  reservationId: string;

  @IsNumber()
  @Min(0)
  @Transform(({ value }) => parseInt(value))
  amountCents: number;

  @IsString()
  @IsOptional()
  currency?: string = 'EUR';

  @IsString()
  @IsOptional()
  externalReference?: string;
}
