import { Transform } from 'class-transformer';
import {
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

const trimString = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class UpdateProfileDto {
  @IsOptional()
  @Transform(trimString)
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @Transform(trimString)
  @ValidateIf((_obj, value) => value !== undefined && value !== '')
  @IsString()
  @Matches(/^[+]?[0-9][0-9\s-]{7,14}$/, {
    message: 'phone must be a valid phone number (8-15 digits)',
  })
  phone?: string;
}
