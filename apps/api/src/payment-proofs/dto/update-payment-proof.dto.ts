import { IsString, IsOptional, IsEnum } from 'class-validator';

export class UpdatePaymentProofDto {
  @IsEnum(['pending', 'verified', 'rejected', 'manual_review'])
  @IsOptional()
  verification_status?: 'pending' | 'verified' | 'rejected' | 'manual_review';

  @IsString()
  @IsOptional()
  verification_notes?: string;

  @IsString()
  @IsOptional()
  ocr_text?: string;

  @IsString()
  @IsOptional()
  file_path?: string;

  @IsString()
  @IsOptional()
  storage_object_id?: string;
}
