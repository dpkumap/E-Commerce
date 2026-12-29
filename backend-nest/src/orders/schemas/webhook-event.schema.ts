import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type WebhookEventDocument = HydratedDocument<WebhookEvent>;

@Schema({ collection: 'webhook_events' })
export class WebhookEvent {
  @Prop({ type: String, required: true, default: 'razorpay' })
  provider: string;

  @Prop({ type: String, required: true, unique: true })
  eventId: string;

  @Prop({ type: String, required: true })
  eventType: string;

  @Prop({ type: Date, default: Date.now })
  receivedAt: Date;
}

export const WebhookEventSchema = SchemaFactory.createForClass(WebhookEvent);

// Retain webhook deduplication records for 30 days.
WebhookEventSchema.index(
  { receivedAt: 1 },
  { expireAfterSeconds: 30 * 24 * 60 * 60 },
);
