import { IsString, IsNumber, IsOptional, Min, IsIn } from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class CreateActivityDto {
  @ApiProperty({ description: 'ID del proveedor de la actividad' })
  @IsString()
  provider_id: string;

  @ApiProperty({ description: 'Título de la actividad' })
  @IsString()
  title: string;

  @ApiProperty({
    description: 'Descripción detallada de la actividad',
    required: false,
  })
  @IsString()
  @IsOptional()
  description?: string;

  @ApiProperty({ description: 'Precio base en centavos', minimum: 1 })
  @IsNumber()
  @Min(1, { message: 'El precio debe ser mayor a 0' })
  @Transform(({ value }) => parseInt(value))
  base_price_cents: number;

  @ApiProperty({ description: 'Código de moneda (ISO 4217)', default: 'COP' })
  @IsString()
  @IsOptional()
  currency?: string = 'COP';

  @ApiProperty({ description: 'Capacidad máxima de participantes', minimum: 1 })
  @IsNumber()
  @Min(1, { message: 'La capacidad debe ser al menos 1' })
  @Transform(({ value }) => parseInt(value))
  capacity: number;

  @ApiProperty({
    description: 'Duración de la actividad en minutos',
    minimum: 1,
    required: false,
  })
  @IsNumber()
  @IsOptional()
  @Min(1, { message: 'La duración debe ser mayor a 0' })
  @Transform(({ value }) => (value ? parseInt(value) : undefined))
  duration_minutes?: number;

  @ApiProperty({
    description: 'Ubicación donde se realiza la actividad',
    required: false,
  })
  @IsString()
  @IsOptional()
  location?: string;

  @ApiProperty({
    description: 'Estado de la actividad',
    enum: ['active', 'inactive', 'draft'],
    default: 'draft',
  })
  @IsString()
  @IsIn(['active', 'inactive', 'draft'])
  @IsOptional()
  status?: string = 'draft';
}
