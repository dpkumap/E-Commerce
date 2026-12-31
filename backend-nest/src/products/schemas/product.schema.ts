import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { SIZE_TYPES, SizeType } from '../product-variants.util';

export { SIZE_TYPES, SizeType };

export const PRODUCT_CATEGORIES = ['men', 'women', 'kid'] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export type ProductDocument = HydratedDocument<Product>;

@Schema({ _id: false })
export class ProductVariant {
  @Prop({ type: String, required: true, trim: true })
  size: string;

  @Prop({ type: Number, required: true, min: 0 })
  stock: number;

  @Prop({ type: String, required: false, trim: true })
  sku?: string;
}

export const ProductVariantSchema =
  SchemaFactory.createForClass(ProductVariant);

@Schema({ collection: 'products', timestamps: true })
export class Product {
  @Prop({ type: Number, required: true, unique: true })
  id: number;

  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: String, required: true, trim: true })
  image: string;

  // Ordered gallery URLs (index 0 = canonical cover/front matching `image`).
  @Prop({ type: [String], default: [] })
  images?: string[];

  @Prop({ type: String, required: true, enum: PRODUCT_CATEGORIES })
  category: ProductCategory;

  @Prop({ type: Number, required: true, min: 0 })
  new_price: number;

  @Prop({ type: Number, required: true, min: 0 })
  old_price: number;

  @Prop({ type: Date, default: Date.now })
  date: Date;

  @Prop({ type: Boolean, default: true })
  available: boolean;

  @Prop({ type: String, trim: true, default: undefined })
  description?: string;

  @Prop({ type: [String], default: [] })
  tags: string[];

  @Prop({ type: Number, default: 10, min: 0 })
  stock: number;

  @Prop({ type: String, enum: SIZE_TYPES, required: false })
  sizeType?: SizeType;

  @Prop({ type: [ProductVariantSchema], default: [] })
  variants?: ProductVariant[];

  // Excluded from normal queries so 768-float vectors never bloat API responses.
  @Prop({ type: [Number], default: undefined, select: false })
  embedding?: number[];
}

export const ProductSchema = SchemaFactory.createForClass(Product);

ProductSchema.index({ category: 1, available: 1 });
ProductSchema.index({ category: 1, available: 1, date: -1 });
ProductSchema.index({ category: 1, available: 1, new_price: 1 });
ProductSchema.index({ new_price: 1 });
ProductSchema.index({ date: -1 });
