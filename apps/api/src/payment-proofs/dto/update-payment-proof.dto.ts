import { IsString, IsOptional, IsEnum } from 'class-validator';

export class UpdatePaymentProofDto {
  @IsEnum(['pending', 'verified', 'rejected', 'manual_review'])
  @IsOptional()
  verification_status?: 'pending' | 'verified' | 'rejected' | 'manual_review';

  @IsString()
  @IsOptional()
  verification_reason?: string;

  @IsString()
  @IsOptional()
  verified_by?: string;

  @IsString()
  @IsOptional()
  ocr_text?: string;
}
