import {
  IsString,
  IsNumber,
  IsOptional,
  IsDateString,
  Min,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateReservationDto {
  @IsString()
  activityId: string;

  @IsString()
  providerId: string;

  @IsString()
  customerId: string;

  @IsDateString()
  startDate: string;

  @IsDateString()
  endDate: string;

  @IsNumber()
  @Min(1)
  @Transform(({ value }) => parseInt(value))
  partySize: number;

  @IsNumber()
  @Min(0)
  @Transform(({ value }) => parseInt(value))
  totalPriceCents: number;

  @IsString()
  @IsOptional()
  currency?: string = 'EUR';

  @IsString()
  @IsOptional()
  notes?: string;
}
