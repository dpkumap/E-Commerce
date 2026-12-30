import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import {
  PRODUCT_CATEGORIES,
  ProductCategory,
} from '../../products/schemas/product.schema';

const emptyToUndefined = ({ value }: { value: unknown }) => {
  if (value === '' || value === null) {
    return undefined;
  }
  return value;
};

export const CHAT_HISTORY_ROLES = ['user', 'model'] as const;
export type ChatHistoryRole = (typeof CHAT_HISTORY_ROLES)[number];

export class ChatHistoryTurnDto {
  @IsIn(CHAT_HISTORY_ROLES)
  role: ChatHistoryRole;

  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'History turn "text" must not be empty' })
  @MaxLength(1000)
  text: string;
}

export class ChatStreamDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'Chat "message" must not be empty' })
  @MaxLength(500)
  message: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => ChatHistoryTurnDto)
  history?: ChatHistoryTurnDto[];

  @IsOptional()
  @Transform(emptyToUndefined)
  @IsIn(PRODUCT_CATEGORIES)
  category?: ProductCategory;

  @IsOptional()
  @Transform(emptyToUndefined)
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxPrice?: number;
}
