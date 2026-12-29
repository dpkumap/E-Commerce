import { createHmac, timingSafeEqual } from 'node:crypto';
import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Razorpay from 'razorpay';

export interface RazorpayOrderSummary {
  id: string;
  amount: number;
  currency: string;
}

@Injectable()
export class RazorpayService {
  private readonly logger = new Logger(RazorpayService.name);
  private readonly keyId: string;
  private readonly keySecret: string;
  private readonly webhookSecret: string;
  private readonly client: Razorpay | null = null;

  constructor(private readonly configService: ConfigService) {
    this.keyId = (this.configService.get<string>('RAZORPAY_KEY_ID') ?? '').trim();
    this.keySecret = (
      this.configService.get<string>('RAZORPAY_KEY_SECRET') ?? ''
    ).trim();
    this.webhookSecret = (
      this.configService.get<string>('RAZORPAY_WEBHOOK_SECRET') ?? ''
    ).trim();

    if (this.isCheckoutConfigured()) {
      this.client = new Razorpay({
        key_id: this.keyId,
        key_secret: this.keySecret,
      });
    } else {
      this.logger.warn(
        'RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET not configured; checkout and payment verify endpoints will return 503 until set.',
      );
    }

    if (!this.isWebhookConfigured()) {
      this.logger.warn(
        'RAZORPAY_WEBHOOK_SECRET not configured; POST /api/payments/webhook will return 503 until set.',
      );
    }
  }

  isCheckoutConfigured(): boolean {
    return Boolean(this.keyId && this.keySecret);
  }

  isWebhookConfigured(): boolean {
    return Boolean(this.webhookSecret);
  }

  getPublicKeyId(): string {
    if (!this.isCheckoutConfigured()) {
      throw new ServiceUnavailableException(
        'Razorpay checkout is unavailable because RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not configured.',
      );
    }
    return this.keyId;
  }

  async createOrder(params: {
    amountInPaise: number;
    receipt: string;
    notes?: Record<string, string>;
  }): Promise<RazorpayOrderSummary> {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'Razorpay checkout is unavailable because RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not configured.',
      );
    }

    try {
      const order = await this.client.orders.create({
        amount: params.amountInPaise,
        currency: 'INR',
        receipt: params.receipt.slice(0, 40),
        ...(params.notes ? { notes: params.notes } : {}),
      });

      return {
        id: order.id,
        amount: Number(order.amount),
        currency: order.currency,
      };
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.error(
        `Razorpay orders.create failed (receipt=${params.receipt}): ${detail}`,
      );
      throw new BadGatewayException(
        'Failed to initialize payment order with Razorpay. Please try again.',
      );
    }
  }

  verifyCheckoutSignature(
    razorpayOrderId: string,
    razorpayPaymentId: string,
    signature: string,
  ): boolean {
    if (!this.isCheckoutConfigured()) {
      throw new ServiceUnavailableException(
        'Razorpay verification is unavailable because RAZORPAY_KEY_SECRET is not configured.',
      );
    }

    const expectedHex = createHmac('sha256', this.keySecret)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    return this.safeCompare(expectedHex, signature);
  }

  verifyWebhookSignature(rawBody: Buffer, signature: string): boolean {
    if (!this.isWebhookConfigured()) {
      throw new ServiceUnavailableException(
        'Razorpay webhooks are unavailable because RAZORPAY_WEBHOOK_SECRET is not configured.',
      );
    }

    const expectedHex = createHmac('sha256', this.webhookSecret)
      .update(rawBody)
      .digest('hex');

    return this.safeCompare(expectedHex, signature);
  }

  private safeCompare(expected: string, actual: string): boolean {
    const expectedBuf = Buffer.from(expected, 'utf8');
    const actualBuf = Buffer.from(actual.trim(), 'utf8');
    if (expectedBuf.length !== actualBuf.length) {
      return false;
    }
    return timingSafeEqual(expectedBuf, actualBuf);
  }
}
