import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  Min,
} from 'class-validator';
import {
  PRODUCT_CATEGORIES,
  ProductCategory,
} from '../schemas/product.schema';

function parseIdsQuery(value: unknown): unknown {
  if (value === undefined || value === null || value === '') return undefined;
  const rawList = Array.isArray(value) ? value : [value];
  const tokens = rawList
    .flatMap((item) => String(item).split(','))
    .map((part) => part.trim())
    .filter(Boolean);
  if (tokens.length === 0) return undefined;
  return Array.from(new Set(tokens.map((t) => Number(t))));
}

export class QueryProductsDto {
  @IsOptional()
  @IsIn(PRODUCT_CATEGORIES)
  category?: ProductCategory;

  @IsOptional()
  @Transform(({ value }) => {
    if (value === undefined || value === null || value === '') return undefined;
    if (value === true || value === 'true') return true;
    if (value === false || value === 'false') return false;
    return value;
  })
  @IsBoolean()
  available?: boolean;

  @IsOptional()
  @Transform(({ value }) => parseIdsQuery(value))
  @IsArray()
  @ArrayMaxSize(50)
  @IsInt({ each: true })
  @Min(1, { each: true })
  ids?: number[];
}
