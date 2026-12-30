import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsInt,
  Min,
} from 'class-validator';

export class AddWishlistItemDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  productId: number;
}

export class SyncWishlistDto {
  @IsArray()
  @ArrayMaxSize(50)
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(1, { each: true })
  productIds: number[];
}
