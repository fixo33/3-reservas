import { IsString, IsOptional, IsEmail } from 'class-validator';

export class CreateProviderDto {
  @IsString()
  name: string;

  @IsEmail()
  @IsOptional()
  contactEmail?: string;
}
