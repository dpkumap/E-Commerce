import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  IsUrl,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  PRODUCT_CATEGORIES,
  ProductCategory,
} from '../schemas/product.schema';

export class CreateProductDto {
  @IsString()
  @MinLength(2)
  @MaxLength(160)
  name: string;

  @IsUrl({ protocols: ['http', 'https'], require_protocol: true })
  image: string;

  @IsOptional()
  @Transform(({ value }) =>
    Array.isArray(value)
      ? value.map((item) => (typeof item === 'string' ? item.trim() : item))
      : value,
  )
  @IsArray()
  @ArrayMaxSize(6)
  @IsUrl(
    { protocols: ['https'], require_protocol: true },
    { each: true, message: 'Each gallery image must be a valid https:// URL' },
  )
  images?: string[];

  @IsIn(PRODUCT_CATEGORIES)
  category: ProductCategory;

  @IsNumber()
  @Min(0)
  new_price: number;

  @IsNumber()
  @Min(0)
  old_price: number;

  @IsOptional()
  @IsBoolean()
  available?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsInt()
  @Min(0)
  stock?: number;
}
