import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';
import { UserRole } from '../../common/interfaces/auth.interface';

export const AUTH_PROVIDERS = ['local', 'google', 'both'] as const;
export type AuthProvider = (typeof AUTH_PROVIDERS)[number];

export type UserDocument = HydratedDocument<User>;

@Schema({ collection: 'users', timestamps: true })
export class User {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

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

  @Prop({ type: Map, of: Number, default: () => new Map<string, number>() })
  cartItems: Map<string, number>;

  @Prop({ type: Date, default: Date.now })
  date: Date;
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
