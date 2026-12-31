import { createHash } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { User, UserDocument } from '../auth/schemas/user.schema';
import { buildCartKey, parseCartKey } from '../cart/cart-key.util';
import { AuthenticatedUser } from '../common/interfaces/auth.interface';
import {
  isValidSize,
  normalizeSize,
} from '../products/product-variants.util';
import { Counter, CounterDocument } from '../products/schemas/counter.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { RedisService } from '../redis/redis.service';
import { CheckoutDto } from './dto/checkout.dto';
import { QueryOrdersDto } from './dto/query-orders.dto';
import { VerifyPaymentDto } from './dto/verify-payment.dto';
import { RazorpayService } from './razorpay.service';
import {
  Order,
  OrderDocument,
  OrderItemSnapshot,
  OrderStatus,
} from './schemas/order.schema';
import {
  WebhookEvent,
  WebhookEventDocument,
} from './schemas/webhook-event.schema';
import {
  releaseOneItemStock,
  reserveOneItemStock,
  StockLineItem,
} from './variant-stock.helper';

interface RequestedLineItem {
  productId: number;
  size?: string;
  quantity: number;
}

interface RazorpayEntityLike {
  id?: string;
  order_id?: string;
  amount?: number | string;
  currency?: string;
  error_description?: string;
  error_reason?: string;
}

interface RazorpayWebhookPayload {
  event?: string;
  payload?: {
    payment?: { entity?: RazorpayEntityLike };
    order?: { entity?: RazorpayEntityLike };
  };
}

const MAX_ITEMS_PER_ORDER = 50;
const MAX_QTY_PER_LINE = 20;

@Injectable()
export class OrdersService {
  private readonly logger = new Logger(OrdersService.name);
  private readonly reservationTtlMin: number;

  constructor(
    @InjectModel(Order.name) private readonly orderModel: Model<OrderDocument>,
    @InjectModel(WebhookEvent.name)
    private readonly webhookEventModel: Model<WebhookEventDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(Counter.name)
    private readonly counterModel: Model<CounterDocument>,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly razorpayService: RazorpayService,
    private readonly redisService: RedisService,
    private readonly configService: ConfigService,
  ) {
    this.reservationTtlMin = this.configService.get<number>(
      'ORDER_RESERVATION_TTL_MIN',
      15,
    );
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      Number((error as { code?: unknown }).code) === 11000
    );
  }

  private normalizeIdempotencyKey(raw?: string): string | undefined {
    if (typeof raw !== 'string') {
      return undefined;
    }
    const trimmed = raw.trim();
    if (!trimmed) {
      return undefined;
    }
    if (trimmed.length > 128) {
      throw new BadRequestException(
        'Idempotency-Key header must not exceed 128 characters.',
      );
    }
    return trimmed;
  }

  private buildPaymentResponse(order: Order | OrderDocument) {
    if (order.status !== 'pending' || !order.providerOrderId) {
      return null;
    }
    return {
      provider: order.paymentProvider,
      keyId: this.razorpayService.isCheckoutConfigured()
        ? this.razorpayService.getPublicKeyId()
        : null,
      orderId: order.providerOrderId,
      amount: order.amountInPaise,
      currency: order.currency,
    };
  }

  private async generateOrderNumber(): Promise<string> {
    const now = new Date();
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(now.getUTCDate()).padStart(2, '0');
    const dateStamp = `${yyyy}${mm}${dd}`;
    const counterId = `orderNumber:${dateStamp}`;

    const counter = await this.counterModel.findOneAndUpdate(
      { _id: counterId },
      { $inc: { seq: 1 } },
      { upsert: true, new: true },
    );
    const seq = String(counter.seq).padStart(6, '0');
    return `CM-${dateStamp}-${seq}`;
  }

  private mergeLineItems(items: RequestedLineItem[]): RequestedLineItem[] {
    const merged = new Map<string, RequestedLineItem>();
    for (const item of items) {
      let normalizedSize: string | undefined;
      if (item.size && item.size.trim()) {
        normalizedSize = normalizeSize(item.size);
        if (!isValidSize(normalizedSize)) {
          throw new BadRequestException(
            `Invalid size "${item.size}" for product #${item.productId}.`,
          );
        }
      }
      const key = buildCartKey(item.productId, normalizedSize);
      const existing = merged.get(key);
      const nextQty = (existing?.quantity ?? 0) + item.quantity;
      if (nextQty > MAX_QTY_PER_LINE) {
        const sizeLabel = normalizedSize ? ` (Size ${normalizedSize})` : '';
        throw new BadRequestException(
          `Quantity for product #${item.productId}${sizeLabel} exceeds maximum of ${MAX_QTY_PER_LINE} per order.`,
        );
      }
      merged.set(key, {
        productId: item.productId,
        ...(normalizedSize ? { size: normalizedSize } : {}),
        quantity: nextQty,
      });
    }

    if (merged.size === 0) {
      throw new BadRequestException('Order must contain at least one item.');
    }
    if (merged.size > MAX_ITEMS_PER_ORDER) {
      throw new BadRequestException(
        `Order cannot contain more than ${MAX_ITEMS_PER_ORDER} distinct lines.`,
      );
    }

    // Deterministic order by (productId, size ?? '') minimizes contention under concurrent bursts.
    return Array.from(merged.values()).sort((a, b) => {
      if (a.productId !== b.productId) return a.productId - b.productId;
      return (a.size ?? '').localeCompare(b.size ?? '');
    });
  }

  private async resolveRequestedItems(
    userId: string,
    dto: CheckoutDto,
  ): Promise<RequestedLineItem[]> {
    if (dto.items && dto.items.length > 0) {
      return this.mergeLineItems(dto.items);
    }

    const user = await this.userModel
      .findById(userId)
      .select('cartItems')
      .lean();
    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const cartEntries =
      user.cartItems instanceof Map
        ? Array.from(user.cartItems.entries())
        : Object.entries((user.cartItems ?? {}) as Record<string, number>);

    const fromCart: RequestedLineItem[] = [];
    for (const [rawKey, rawQty] of cartEntries) {
      const parsed = parseCartKey(rawKey);
      const quantity = Number(rawQty);
      if (parsed && Number.isInteger(quantity) && quantity >= 1) {
        fromCart.push({
          productId: parsed.productId,
          ...(parsed.size ? { size: parsed.size } : {}),
          quantity,
        });
      }
    }

    if (fromCart.length === 0) {
      throw new BadRequestException('Your cart is empty.');
    }

    return this.mergeLineItems(fromCart);
  }

  private async reserveStockAtomically(
    items: RequestedLineItem[],
  ): Promise<OrderItemSnapshot[]> {
    const reserved: StockLineItem[] = [];
    const snapshots: OrderItemSnapshot[] = [];

    try {
      for (const item of items) {
        const updated = await reserveOneItemStock(this.productModel, item);

        if (!updated) {
          const existing = await this.productModel
            .findOne({ id: item.productId })
            .select('id name available stock variants')
            .lean();

          if (!existing) {
            throw new NotFoundException(
              `Product #${item.productId} no longer exists.`,
            );
          }
          if (!existing.available) {
            throw new ConflictException(
              `Product #${existing.id} ("${existing.name}") is currently unavailable.`,
            );
          }

          const hasVariants =
            Array.isArray(existing.variants) && existing.variants.length > 0;
          if (hasVariants) {
            if (!item.size) {
              throw new BadRequestException(
                `Please select a size for product #${existing.id} ("${existing.name}").`,
              );
            }
            const variant = existing.variants?.find(
              (v) => v.size === item.size,
            );
            if (!variant) {
              throw new BadRequestException(
                `Size "${item.size}" does not exist on product #${existing.id} ("${existing.name}").`,
              );
            }
            throw new ConflictException(
              `Insufficient stock for product #${existing.id} ("${existing.name}", Size ${item.size}). Available: ${variant.stock}, requested: ${item.quantity}.`,
            );
          }

          if (item.size) {
            throw new BadRequestException(
              `Product #${existing.id} ("${existing.name}") does not support size variants.`,
            );
          }

          throw new ConflictException(
            `Insufficient stock for product #${existing.id} ("${existing.name}"). Available: ${existing.stock ?? 0}, requested: ${item.quantity}.`,
          );
        }

        reserved.push({
          productId: item.productId,
          ...(item.size ? { size: item.size } : {}),
          quantity: item.quantity,
        });

        const matchedVariant = item.size
          ? updated.variants?.find((v) => v.size === item.size)
          : undefined;

        const unitPrice = updated.new_price;
        const lineTotal = Math.round(unitPrice * item.quantity * 100) / 100;
        snapshots.push({
          productId: updated.id,
          ...(item.size ? { size: item.size } : {}),
          ...(matchedVariant?.sku ? { sku: matchedVariant.sku } : {}),
          name: updated.name,
          image: updated.image,
          category: updated.category,
          unitPrice,
          quantity: item.quantity,
          lineTotal,
        });
      }

      return snapshots;
    } catch (error) {
      await this.compensateStock(reserved);
      throw error;
    }
  }

  private async compensateStock(
    items: ReadonlyArray<StockLineItem>,
  ): Promise<void> {
    for (const item of items) {
      try {
        await releaseOneItemStock(this.productModel, item, this.logger);
      } catch (error) {
        const detail = error instanceof Error ? error.message : String(error);
        const sizeNote = item.size ? ` size="${item.size}"` : '';
        this.logger.error(
          `CRITICAL: failed to restore stock for product #${item.productId}${sizeNote} (qty=${item.quantity}): ${detail}`,
        );
      }
    }
  }

  private async clearOrderedItemsFromCart(
    userId: Types.ObjectId | string,
    items: ReadonlyArray<StockLineItem>,
  ): Promise<void> {
    try {
      const user = await this.userModel.findById(userId).select('cartItems');
      if (!user || !user.cartItems) {
        return;
      }

      const unsetPayload: Record<string, ''> = {};
      const incPayload: Record<string, number> = {};

      for (const item of items) {
        const key = buildCartKey(item.productId, item.size);
        const currentQty = user.cartItems.get(key) ?? 0;
        if (currentQty <= 0) {
          continue;
        }
        if (currentQty <= item.quantity) {
          unsetPayload[`cartItems.${key}`] = '';
        } else {
          incPayload[`cartItems.${key}`] = -item.quantity;
        }
      }

      const update: Record<string, unknown> = {};
      if (Object.keys(unsetPayload).length > 0) {
        update.$unset = unsetPayload;
      }
      if (Object.keys(incPayload).length > 0) {
        update.$inc = incPayload;
      }
      if (Object.keys(update).length > 0) {
        await this.userModel.updateOne({ _id: userId }, update);
      }
    } catch (error) {
      const detail = error instanceof Error ? error.message : String(error);
      this.logger.warn(
        `Failed to clear ordered items from cart (userId=${userId.toString()}): ${detail}`,
      );
    }
  }

  async checkout(
    user: AuthenticatedUser,
    dto: CheckoutDto,
    rawIdempotencyKey?: string,
  ) {
    // Fail cleanly with 503 before reserving stock if Razorpay keys are unset.
    this.razorpayService.getPublicKeyId();

    const userObjectId = new Types.ObjectId(user.userId);
    const idempotencyKey = this.normalizeIdempotencyKey(rawIdempotencyKey);

    if (idempotencyKey) {
      const existing = await this.orderModel
        .findOne({ userId: userObjectId, idempotencyKey })
        .lean();
      if (existing) {
        return {
          order: existing,
          payment: this.buildPaymentResponse(existing),
        };
      }
    }

    const requestedItems = await this.resolveRequestedItems(user.userId, dto);
    const itemSnapshots = await this.reserveStockAtomically(requestedItems);

    const subtotal =
      Math.round(
        itemSnapshots.reduce((sum, item) => sum + item.lineTotal, 0) * 100,
      ) / 100;
    const totalAmount = subtotal;
    const amountInPaise = Math.round(totalAmount * 100);

    if (amountInPaise <= 0) {
      await this.compensateStock(itemSnapshots);
      throw new BadRequestException('Order total must be greater than zero.');
    }

    const orderNumber = await this.generateOrderNumber();
    const expiresAt = new Date(Date.now() + this.reservationTtlMin * 60 * 1000);

    let razorpayOrderId: string;
    try {
      const razorpayOrder = await this.razorpayService.createOrder({
        amountInPaise,
        receipt: orderNumber,
        notes: {
          orderNumber,
          userId: user.userId,
        },
      });
      razorpayOrderId = razorpayOrder.id;
    } catch (error) {
      await this.compensateStock(itemSnapshots);
      await this.redisService.bumpCatalogVersion();

      await this.orderModel.create({
        orderNumber,
        userId: userObjectId,
        items: itemSnapshots,
        currency: 'INR',
        subtotal,
        totalAmount,
        amountInPaise,
        shippingAddress: {
          ...dto.shippingAddress,
          country: dto.shippingAddress.country ?? 'India',
        },
        status: 'failed',
        stockState: 'released',
        paymentProvider: 'razorpay',
        failureReason: 'Failed to create payment order with Razorpay',
        expiresAt,
      });

      throw error;
    }

    try {
      const order = await this.orderModel.create({
        orderNumber,
        userId: userObjectId,
        items: itemSnapshots,
        currency: 'INR',
        subtotal,
        totalAmount,
        amountInPaise,
        shippingAddress: {
          ...dto.shippingAddress,
          country: dto.shippingAddress.country ?? 'India',
        },
        status: 'pending',
        stockState: 'reserved',
        paymentProvider: 'razorpay',
        providerOrderId: razorpayOrderId,
        expiresAt,
        ...(idempotencyKey ? { idempotencyKey } : {}),
      });

      await this.redisService.bumpCatalogVersion();
      const orderObj = order.toObject();

      return {
        order: orderObj,
        payment: this.buildPaymentResponse(orderObj),
      };
    } catch (error) {
      // Immediately release reserved stock if persistence fails (including idempotency race).
      await this.compensateStock(itemSnapshots);
      await this.redisService.bumpCatalogVersion();

      if (idempotencyKey && this.isDuplicateKeyError(error)) {
        this.logger.warn(
          `Idempotency race detected (userId=${user.userId}, key=${idempotencyKey}); released duplicate stock reservation and orphaned providerOrderId=${razorpayOrderId}.`,
        );
        const winningOrder = await this.orderModel
          .findOne({ userId: userObjectId, idempotencyKey })
          .lean();
        if (winningOrder) {
          return {
            order: winningOrder,
            payment: this.buildPaymentResponse(winningOrder),
          };
        }
      }

      this.logger.error(
        `Order creation failed after reserving Razorpay order ${razorpayOrderId}; stock released.`,
      );
      throw error;
    }
  }

  async verifyPayment(user: AuthenticatedUser, dto: VerifyPaymentDto) {
    const order = await this.orderModel.findById(dto.orderId).lean();
    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    if (
      order.userId.toString() !== user.userId &&
      user.role !== 'admin'
    ) {
      throw new ForbiddenException('You do not have access to this order.');
    }

    // Bind verification strictly to the Razorpay order ID stored on our Order document.
    if (!order.providerOrderId || order.providerOrderId !== dto.razorpayOrderId) {
      throw new BadRequestException(
        'razorpayOrderId does not match this order.',
      );
    }

    const isValid = this.razorpayService.verifyCheckoutSignature(
      dto.razorpayOrderId,
      dto.razorpayPaymentId,
      dto.razorpaySignature,
    );
    if (!isValid) {
      throw new BadRequestException('Invalid Razorpay payment signature.');
    }

    const updated = await this.markOrderPaid(
      order._id,
      dto.razorpayPaymentId,
      'verify',
    );
    return {
      success: true,
      order: updated,
    };
  }

  async markOrderPaid(
    orderId: Types.ObjectId | string,
    providerPaymentId: string,
    source: 'verify' | 'webhook',
  ) {
    const now = new Date();

    // Normal path: atomically transition pending/reserved -> paid/deducted once.
    const paid = await this.orderModel
      .findOneAndUpdate(
        {
          _id: orderId,
          status: 'pending',
          stockState: 'reserved',
        },
        {
          $set: {
            status: 'paid',
            stockState: 'deducted',
            providerPaymentId,
            paidAt: now,
          },
          $unset: { failureReason: '' },
        },
        { new: true },
      )
      .lean();

    if (paid) {
      await this.clearOrderedItemsFromCart(paid.userId, paid.items);
      return paid;
    }

    const existing = await this.orderModel.findById(orderId).lean();
    if (!existing) {
      throw new NotFoundException('Order not found.');
    }

    if (existing.status === 'paid') {
      return existing;
    }

    // Late capture after failed/expired/cancelled: never silently drop captured revenue.
    if (
      existing.stockState === 'released' &&
      ['failed', 'expired', 'cancelled'].includes(existing.status)
    ) {
      let reReserved = false;
      const attempted: StockLineItem[] = [];

      try {
        const sortedItems = [...existing.items].sort((a, b) => {
          if (a.productId !== b.productId) return a.productId - b.productId;
          return (a.size ?? '').localeCompare(b.size ?? '');
        });
        for (const item of sortedItems) {
          const dec = await reserveOneItemStock(this.productModel, item);
          if (!dec) {
            const sizeNote = item.size ? ` (Size ${item.size})` : '';
            throw new Error(
              `Insufficient stock for product #${item.productId}${sizeNote}`,
            );
          }
          attempted.push({
            productId: item.productId,
            ...(item.size ? { size: item.size } : {}),
            quantity: item.quantity,
          });
        }
        reReserved = true;
      } catch (error) {
        await this.compensateStock(attempted);
        const detail = error instanceof Error ? error.message : String(error);
        this.logger.warn(
          `MANUAL_REVIEW: Late payment capture (${source}) for order ${existing.orderNumber} could not re-reserve stock: ${detail}`,
        );
      }

      const latePaid = await this.orderModel
        .findOneAndUpdate(
          {
            _id: orderId,
            status: { $in: ['failed', 'expired', 'cancelled'] },
          },
          {
            $set: {
              status: 'paid',
              stockState: reReserved ? 'deducted' : 'released',
              providerPaymentId,
              paidAt: now,
              ...(reReserved
                ? {}
                : {
                    failureReason:
                      'LATE_CAPTURE_INSUFFICIENT_STOCK_MANUAL_REVIEW',
                  }),
            },
          },
          { new: true },
        )
        .lean();

      if (latePaid) {
        if (reReserved) {
          await this.redisService.bumpCatalogVersion();
        }
        await this.clearOrderedItemsFromCart(latePaid.userId, latePaid.items);
        return latePaid;
      }
    }

    return (await this.orderModel.findById(orderId).lean()) ?? existing;
  }

  private async releaseOrderStockOnce(
    orderId: Types.ObjectId | string,
    targetStatus: Extract<OrderStatus, 'failed' | 'cancelled' | 'expired'>,
    failureReason?: string,
  ): Promise<Order | null> {
    const transitioned = await this.orderModel
      .findOneAndUpdate(
        {
          _id: orderId,
          stockState: 'reserved',
          status: { $in: ['pending', 'failed'] },
        },
        {
          $set: {
            stockState: 'released',
            status: targetStatus,
            ...(failureReason ? { failureReason } : {}),
          },
        },
        { new: true },
      )
      .lean();

    if (!transitioned) {
      return null;
    }

    await this.compensateStock(transitioned.items);
    await this.redisService.bumpCatalogVersion();
    return transitioned;
  }

  async handleRazorpayWebhook(
    rawBody: Buffer | undefined,
    signatureHeader: string | undefined,
    eventIdHeader: string | undefined,
  ) {
    if (!rawBody || rawBody.length === 0) {
      throw new BadRequestException('Missing raw webhook body.');
    }

    const signature = signatureHeader?.trim() ?? '';
    if (!signature) {
      throw new UnauthorizedException('Missing x-razorpay-signature header.');
    }

    const isValid = this.razorpayService.verifyWebhookSignature(
      rawBody,
      signature,
    );
    if (!isValid) {
      throw new UnauthorizedException('Invalid webhook signature.');
    }

    let payload: RazorpayWebhookPayload;
    try {
      payload = JSON.parse(rawBody.toString('utf8')) as RazorpayWebhookPayload;
    } catch {
      throw new BadRequestException('Invalid webhook JSON payload.');
    }

    const eventType = payload.event ?? 'unknown';
    const eventId =
      eventIdHeader?.trim() ||
      `sha256:${createHash('sha256').update(rawBody).digest('hex')}`;

    try {
      await this.webhookEventModel.create({
        provider: 'razorpay',
        eventId,
        eventType,
        receivedAt: new Date(),
      });
    } catch (error) {
      if (this.isDuplicateKeyError(error)) {
        return { received: true, duplicate: true, eventId };
      }
      throw error;
    }

    try {
      const paymentEntity = payload.payload?.payment?.entity;
      const orderEntity = payload.payload?.order?.entity;

      if (eventType === 'payment.captured' || eventType === 'order.paid') {
        const providerOrderId = paymentEntity?.order_id ?? orderEntity?.id;
        const providerPaymentId = paymentEntity?.id ?? 'unknown';
        const amount = Number(paymentEntity?.amount ?? orderEntity?.amount);
        const currency = paymentEntity?.currency ?? orderEntity?.currency;

        if (!providerOrderId) {
          this.logger.warn(
            `Webhook ${eventType} (${eventId}) missing providerOrderId; ignoring.`,
          );
          return { received: true, ignored: true };
        }

        const order = await this.orderModel
          .findOne({ providerOrderId })
          .lean();
        if (!order) {
          this.logger.warn(
            `Webhook ${eventType} (${eventId}) references unknown providerOrderId=${providerOrderId}.`,
          );
          return { received: true, ignored: true };
        }

        if (amount !== order.amountInPaise || currency !== 'INR') {
          this.logger.error(
            `Webhook amount/currency mismatch for order ${order.orderNumber}: expected ${order.amountInPaise} INR, got ${amount} ${currency}.`,
          );
          return { received: true, ignored: true, reason: 'amount_mismatch' };
        }

        await this.markOrderPaid(order._id, providerPaymentId, 'webhook');
        return { received: true, processed: true, eventType };
      }

      if (eventType === 'payment.failed') {
        const providerOrderId = paymentEntity?.order_id ?? orderEntity?.id;
        if (!providerOrderId) {
          return { received: true, ignored: true };
        }

        const order = await this.orderModel
          .findOne({ providerOrderId })
          .lean();
        if (!order) {
          return { received: true, ignored: true };
        }

        const reason =
          paymentEntity?.error_description ||
          paymentEntity?.error_reason ||
          'Payment failed at Razorpay';

        await this.releaseOrderStockOnce(order._id, 'failed', reason);
        return { received: true, processed: true, eventType };
      }

      return { received: true, ignored: true, eventType };
    } catch (error) {
      // Remove deduplication marker so Razorpay's retry can reprocess cleanly.
      await this.webhookEventModel
        .deleteOne({ provider: 'razorpay', eventId })
        .catch(() => undefined);
      throw error;
    }
  }

  async listMyOrders(userId: string, query: QueryOrdersDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
    };
    if (query.status) {
      filter.status = query.status;
    }

    const [orders, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.orderModel.countDocuments(filter),
    ]);

    return {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      orders,
    };
  }

  async listAllOrders(query: QueryOrdersDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filter: Record<string, unknown> = {};
    if (query.status) {
      filter.status = query.status;
    }

    const [orders, total] = await Promise.all([
      this.orderModel
        .find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.orderModel.countDocuments(filter),
    ]);

    return {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
      orders,
    };
  }

  async getOrderById(user: AuthenticatedUser, orderId: string) {
    if (!Types.ObjectId.isValid(orderId)) {
      throw new BadRequestException('Invalid order ID.');
    }

    const order = await this.orderModel.findById(orderId).lean();
    if (!order) {
      throw new NotFoundException('Order not found.');
    }

    if (
      order.userId.toString() !== user.userId &&
      user.role !== 'admin'
    ) {
      throw new ForbiddenException('You do not have access to this order.');
    }

    return order;
  }

  async cancelOrder(user: AuthenticatedUser, orderId: string) {
    if (!Types.ObjectId.isValid(orderId)) {
      throw new BadRequestException('Invalid order ID.');
    }

    const existing = await this.orderModel.findById(orderId).lean();
    if (!existing) {
      throw new NotFoundException('Order not found.');
    }

    if (existing.userId.toString() !== user.userId) {
      throw new ForbiddenException('You can only cancel your own orders.');
    }

    if (existing.status === 'cancelled') {
      return { success: true, order: existing };
    }

    if (existing.status !== 'pending') {
      throw new ConflictException(
        `Cannot cancel order in status "${existing.status}".`,
      );
    }

    const cancelled = await this.releaseOrderStockOnce(
      existing._id,
      'cancelled',
      'Cancelled by customer',
    );
    if (!cancelled) {
      const latest = await this.orderModel.findById(orderId).lean();
      if (latest?.status === 'cancelled') {
        return { success: true, order: latest };
      }
      throw new ConflictException(
        `Order could not be cancelled (current status: "${latest?.status ?? 'unknown'}").`,
      );
    }

    return { success: true, order: cancelled };
  }

  async expireStaleOrders() {
    const now = new Date();
    const overdueOrders = await this.orderModel
      .find({
        status: 'pending',
        stockState: 'reserved',
        expiresAt: { $lt: now },
      })
      .select('_id')
      .limit(100)
      .lean();

    const expiredIds: string[] = [];
    for (const candidate of overdueOrders) {
      const released = await this.releaseOrderStockOnce(
        candidate._id,
        'expired',
        'Reservation expired before payment completion',
      );
      if (released) {
        expiredIds.push(candidate._id.toString());
      }
    }

    return {
      expiredCount: expiredIds.length,
      orderIds: expiredIds,
    };
  }
}
