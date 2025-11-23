import { IsString, IsNotEmpty, IsOptional, IsNumber } from 'class-validator';

export class CreatePaymentProofDto {
  @IsString()
  @IsNotEmpty()
  reservation_id: string;

  @IsString()
  @IsNotEmpty()
  customer_id: string;

  @IsString()
  @IsNotEmpty()
  file_path: string;

  @IsString()
  @IsOptional()
  storage_object_id?: string;

  @IsString()
  @IsOptional()
  ocr_text?: string;

  @IsNumber()
  @IsOptional()
  amount_detected?: number;

  @IsString()
  @IsOptional()
  verification_notes?: string;
}
