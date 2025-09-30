import {
  IsString,
  IsOptional,
  IsEmail,
  IsEnum,
  IsObject,
  ValidateNested,
  Matches,
  IsNumber,
  Min,
  IsArray,
} from 'class-validator';
import { Type } from 'class-transformer';

enum ProviderType {
  ACCOMMODATION = 'accommodation',
  ACTIVITY = 'activity',
}

class ContactInfoDto {
  @IsString()
  @Matches(/^\+[1-9]\d{1,14}$/, {
    message: 'Phone must be in E.164 format',
  })
  phone: string;

  @IsEmail()
  email: string;

  @IsString()
  @IsOptional()
  address?: string;

  @IsString()
  @IsOptional()
  website?: string;

  @IsString()
  @IsOptional()
  emergency_contact?: string;
}

class GroupDiscountDto {
  @IsNumber()
  @Min(1)
  min_size: number;

  @IsNumber()
  @Min(0)
  discount_percent: number;
}

class PricingRulesDto {
  @IsNumber()
  @Min(0)
  base_price_cents: number;

  @IsString()
  currency: string;

  @IsObject()
  @IsOptional()
  seasonal_multipliers?: Record<string, number>;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GroupDiscountDto)
  @IsOptional()
  group_discounts?: GroupDiscountDto[];

  @IsObject()
  @IsOptional()
  extra_fees?: Record<string, number>;
}

class RecurringAvailabilityDto {
  @IsArray()
  @IsNumber({}, { each: true })
  days_of_week: number[];

  @IsArray()
  @IsString({ each: true })
  time_slots: string[];
}

class AvailabilityCalendarDto {
  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  blocked_dates?: string[];

  @IsObject()
  @IsOptional()
  available_slots?: Record<string, string[]>;

  @ValidateNested()
  @Type(() => RecurringAvailabilityDto)
  @IsOptional()
  recurring_availability?: RecurringAvailabilityDto;
}

export class CreateProviderDto {
  @IsString()
  name: string;

  @IsEnum(ProviderType)
  type: ProviderType;

  @ValidateNested()
  @Type(() => ContactInfoDto)
  contact_info: ContactInfoDto;

  @ValidateNested()
  @Type(() => PricingRulesDto)
  @IsOptional()
  pricing_rules?: PricingRulesDto;

  @ValidateNested()
  @Type(() => AvailabilityCalendarDto)
  @IsOptional()
  availability_calendar?: AvailabilityCalendarDto;
}
