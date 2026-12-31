import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { ProductCategory } from '../../products/schemas/product.schema';

export const ORDER_STATUSES = [
  'pending',
  'paid',
  'failed',
  'cancelled',
  'expired',
  'refunded',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const ORDER_STOCK_STATES = ['reserved', 'deducted', 'released'] as const;
export type OrderStockState = (typeof ORDER_STOCK_STATES)[number];

export type OrderDocument = HydratedDocument<Order>;

@Schema({ _id: false })
export class OrderItemSnapshot {
  @Prop({ type: Number, required: true })
  productId: number;

  @Prop({ type: String, required: false, trim: true })
  size?: string;

  @Prop({ type: String, required: false, trim: true })
  sku?: string;

  @Prop({ type: String, required: true, trim: true })
  name: string;

  @Prop({ type: String, required: true, trim: true })
  image: string;

  @Prop({ type: String, required: true })
  category: ProductCategory;

  @Prop({ type: Number, required: true, min: 0 })
  unitPrice: number;

  @Prop({ type: Number, required: true, min: 1 })
  quantity: number;

  @Prop({ type: Number, required: true, min: 0 })
  lineTotal: number;
}

export const OrderItemSnapshotSchema =
  SchemaFactory.createForClass(OrderItemSnapshot);

@Schema({ _id: false })
export class ShippingAddressSnapshot {
  @Prop({ type: String, required: true, trim: true })
  fullName: string;

  @Prop({ type: String, required: true, trim: true })
  phone: string;

  @Prop({ type: String, required: true, trim: true })
  line1: string;

  @Prop({ type: String, trim: true, default: undefined })
  line2?: string;

  @Prop({ type: String, required: true, trim: true })
  city: string;

  @Prop({ type: String, required: true, trim: true })
  state: string;

  @Prop({ type: String, required: true, trim: true })
  postalCode: string;

  @Prop({ type: String, required: true, trim: true, default: 'India' })
  country: string;
}

export const ShippingAddressSnapshotSchema = SchemaFactory.createForClass(
  ShippingAddressSnapshot,
);

@Schema({ collection: 'orders', timestamps: true })
export class Order {
  @Prop({ type: String, required: true, unique: true })
  orderNumber: string;

  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ type: [OrderItemSnapshotSchema], required: true })
  items: OrderItemSnapshot[];

  @Prop({ type: String, required: true, default: 'INR' })
  currency: string;

  @Prop({ type: Number, required: true, min: 0 })
  subtotal: number;

  @Prop({ type: Number, required: true, min: 0 })
  totalAmount: number;

  @Prop({ type: Number, required: true, min: 0 })
  amountInPaise: number;

  @Prop({ type: ShippingAddressSnapshotSchema, required: true })
  shippingAddress: ShippingAddressSnapshot;

  @Prop({ type: String, required: true, enum: ORDER_STATUSES, default: 'pending' })
  status: OrderStatus;

  @Prop({
    type: String,
    required: true,
    enum: ORDER_STOCK_STATES,
    default: 'reserved',
  })
  stockState: OrderStockState;

  @Prop({ type: String, required: true, default: 'razorpay' })
  paymentProvider: string;

  @Prop({ type: String, default: undefined })
  providerOrderId?: string;

  @Prop({ type: String, default: undefined })
  providerPaymentId?: string;

  @Prop({ type: Date, default: undefined })
  paidAt?: Date;

  @Prop({ type: String, default: undefined })
  failureReason?: string;

  @Prop({ type: Date, required: true })
  expiresAt: Date;

  @Prop({ type: String, default: undefined })
  idempotencyKey?: string;
}

export const OrderSchema = SchemaFactory.createForClass(Order);

OrderSchema.index({ providerOrderId: 1 }, { unique: true, sparse: true });
OrderSchema.index({ providerPaymentId: 1 }, { sparse: true });
OrderSchema.index({ status: 1, expiresAt: 1 });
OrderSchema.index({ userId: 1, createdAt: -1 });
// Use partialFilterExpression (NOT sparse) so multiple orders per user without
// an Idempotency-Key never collide on (userId, null).
OrderSchema.index(
  { userId: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $type: 'string' } },
  },
);
