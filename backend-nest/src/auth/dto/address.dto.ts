import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
} from 'class-validator';
import { ADDRESS_LABELS, AddressLabel } from '../schemas/user.schema';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

const PHONE_REGEX = /^[+]?[0-9][0-9\s-]{7,14}$/;
const PIN_REGEX = /^[1-9][0-9]{5}$/;

export class CreateAddressDto {
  @IsOptional()
  @IsIn(ADDRESS_LABELS, { message: 'label must be Home, Work, or Other' })
  label?: AddressLabel;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  fullName: string;

  @Transform(trimString)
  @IsString()
  @Matches(PHONE_REGEX, {
    message: 'phone must be a valid phone number (8-15 digits)',
  })
  phone: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  line1: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(200)
  line2?: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  city: string;

  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  state: string;

  @Transform(trimString)
  @IsString()
  @Matches(PIN_REGEX, {
    message: 'postalCode must be a valid 6-digit Indian PIN code',
  })
  postalCode: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateAddressDto {
  @IsOptional()
  @IsIn(ADDRESS_LABELS, { message: 'label must be Home, Work, or Other' })
  label?: AddressLabel;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  fullName?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(PHONE_REGEX, {
    message: 'phone must be a valid phone number (8-15 digits)',
  })
  phone?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  line1?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MaxLength(200)
  line2?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  city?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  state?: string;

  @IsOptional()
  @Transform(trimString)
  @IsString()
  @Matches(PIN_REGEX, {
    message: 'postalCode must be a valid 6-digit Indian PIN code',
  })
  postalCode?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}
