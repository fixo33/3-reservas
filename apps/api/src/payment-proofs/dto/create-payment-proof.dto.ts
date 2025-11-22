import { IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CreatePaymentProofDto {
  @IsString()
  @IsNotEmpty()
  reservation_id: string;

  @IsString()
  @IsNotEmpty()
  storage_path: string;

  @IsString()
  @IsNotEmpty()
  sha256: string;

  @IsString()
  @IsOptional()
  ocr_text?: string;
}
