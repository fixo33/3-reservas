import { IsString, IsOptional, Matches } from 'class-validator';
import { Transform } from 'class-transformer';
import * as crypto from 'crypto';

export class CreateCustomerDto {
  @IsString()
  @Matches(/^\+[1-9]\d{1,14}$/, { message: 'Phone must be in E.164 format' })
  phoneE164: string;

  @IsString()
  @IsOptional()
  name?: string;

  // Transform to generate hash automatically
  @Transform(({ obj }) => {
    if (obj.phoneE164) {
      return crypto.createHash('sha256').update(obj.phoneE164).digest('hex');
    }
    return undefined;
  })
  phoneHashSha256?: string;
}
