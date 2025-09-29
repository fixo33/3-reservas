import {
  IsOptional,
  IsString,
  IsIn,
  IsNumber,
  Min,
  Max,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class QueryActivitiesDto {
  @ApiProperty({
    description: 'Término de búsqueda por título o descripción',
    required: false,
  })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiProperty({
    description: 'ID del proveedor para filtrar',
    required: false,
  })
  @IsOptional()
  @IsString()
  provider_id?: string;

  @ApiProperty({
    description: 'Estado de la actividad',
    enum: ['active', 'inactive', 'draft'],
    required: false,
  })
  @IsOptional()
  @IsIn(['active', 'inactive', 'draft'])
  status?: string;

  @ApiProperty({
    description: 'Campo para ordenar',
    enum: [
      'title',
      'provider',
      'base_price_cents',
      'capacity',
      'status',
      'created_at',
    ],
    default: 'title',
  })
  @IsOptional()
  @IsIn([
    'title',
    'provider',
    'base_price_cents',
    'capacity',
    'status',
    'created_at',
  ])
  sortBy?: string = 'title';

  @ApiProperty({
    description: 'Dirección del ordenamiento',
    enum: ['asc', 'desc'],
    default: 'asc',
  })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  sortOrder?: string = 'asc';

  @ApiProperty({ description: 'Número de página', minimum: 1, default: 1 })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Transform(({ value }) => parseInt(value) || 1)
  page?: number = 1;

  @ApiProperty({
    description: 'Número de elementos por página',
    minimum: 1,
    maximum: 100,
    default: 10,
  })
  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(100)
  @Transform(({ value }) => parseInt(value) || 10)
  limit?: number = 10;
}
