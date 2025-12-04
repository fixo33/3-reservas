import { IsString, IsOptional, Matches } from 'class-validator';

export class CreateCustomerDto {
  @IsString()
  @Matches(/^\+[1-9]\d{1,14}$/, { message: 'Phone must be in E.164 format' })
  phoneE164: string;

  @IsString()
  @IsOptional()
  name?: string;
}
