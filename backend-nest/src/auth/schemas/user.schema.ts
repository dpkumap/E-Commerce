import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';
import { UserRole } from '../../common/interfaces/auth.interface';

export const AUTH_PROVIDERS = ['local', 'google', 'both'] as const;
export type AuthProvider = (typeof AUTH_PROVIDERS)[number];

export const ADDRESS_LABELS = ['Home', 'Work', 'Other'] as const;
export type AddressLabel = (typeof ADDRESS_LABELS)[number];

@Schema({ _id: true })
export class SavedAddress {
  _id?: Types.ObjectId;

  @Prop({ type: String, enum: ADDRESS_LABELS, default: 'Home' })
  label: AddressLabel;

  @Prop({ required: true, trim: true })
  fullName: string;

  @Prop({ required: true, trim: true })
  phone: string;

  @Prop({ required: true, trim: true })
  line1: string;

  @Prop({ type: String, required: false, trim: true })
  line2?: string;

  @Prop({ required: true, trim: true })
  city: string;

  @Prop({ required: true, trim: true })
  state: string;

  @Prop({ required: true, trim: true })
  postalCode: string;

  @Prop({ type: Boolean, default: false })
  isDefault: boolean;
}

export const SavedAddressSchema = SchemaFactory.createForClass(SavedAddress);

export type UserDocument = HydratedDocument<User>;

@Schema({ collection: 'users', timestamps: true })
export class User {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ type: String, required: false, trim: true })
  phone?: string;

  @Prop({ type: String, required: false, select: false })
  password?: string;

  @Prop({ type: String, required: false, select: false })
  googleId?: string;

  @Prop({ type: String, enum: AUTH_PROVIDERS, default: 'local' })
  authProvider: AuthProvider;

  @Prop({ type: String, required: false, trim: true })
  avatar?: string;

  @Prop({ type: String, enum: ['user', 'admin'], default: 'user' })
  role: UserRole;

  @Prop({ type: Number, default: 0, select: false })
  tokenVersion: number;

  @Prop({ type: [SavedAddressSchema], default: [] })
  addresses: SavedAddress[];

  @Prop({ type: [Number], default: [] })
  wishlist: number[];

  @Prop({ type: Map, of: Number, default: () => new Map<string, number>() })
  cartItems: Map<string, number>;

  @Prop({ type: Date, default: Date.now })
  date: Date;

  createdAt?: Date;
  updatedAt?: Date;
}

export const UserSchema = SchemaFactory.createForClass(User);

// Unique only when googleId is a string, avoiding duplicate-key collisions for local users.
UserSchema.index(
  { googleId: 1 },
  {
    unique: true,
    partialFilterExpression: { googleId: { $type: 'string' } },
  },
);
