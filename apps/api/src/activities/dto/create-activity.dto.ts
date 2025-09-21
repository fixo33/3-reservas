import { IsString, IsNumber, IsOptional, Min } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateActivityDto {
  @IsString()
  providerId: string;

  @IsString()
  title: string;

  @IsString()
  @IsOptional()
  description?: string;

  @IsNumber()
  @Min(0)
  @Transform(({ value }) => parseInt(value))
  basePriceCents: number;

  @IsString()
  @IsOptional()
  currency?: string = 'EUR';

  @IsNumber()
  @IsOptional()
  @Min(1)
  @Transform(({ value }) => value ? parseInt(value) : undefined)
  capacity?: number;
}