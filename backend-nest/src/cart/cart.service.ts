import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../auth/schemas/user.schema';
import {
  isValidSize,
  normalizeSize,
} from '../products/product-variants.util';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { buildCartKey, parseCartKey } from './cart-key.util';
import { AddCartItemDto } from './dto/add-cart-item.dto';
import { SyncCartDto } from './dto/sync-cart.dto';

export interface EnrichedCartLine {
  cartKey: string;
  productId: number;
  size?: string;
  sku?: string;
  name: string;
  image: string;
  category: string;
  quantity: number;
  unitPrice: number;
  availableStock: number;
  lineSubtotal: number;
  available: boolean;
}

@Injectable()
export class CartService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
  ) {}

  private mapToObject(
    cartItems?: Map<string, number> | Record<string, number>,
  ): Record<string, number> {
    if (!cartItems) {
      return {};
    }
    if (cartItems instanceof Map) {
      return Object.fromEntries(cartItems.entries());
    }
    return { ...cartItems };
  }

  private async enrichCart(cartObj: Record<string, number>): Promise<EnrichedCartLine[]> {
    const parsedEntries: Array<{
      cartKey: string;
      productId: number;
      size?: string;
      quantity: number;
    }> = [];
    const productIds = new Set<number>();

    for (const [key, rawQty] of Object.entries(cartObj)) {
      const qty = Number(rawQty);
      if (!Number.isInteger(qty) || qty <= 0) continue;
      const parsed = parseCartKey(key);
      if (!parsed) continue;
      productIds.add(parsed.productId);
      parsedEntries.push({
        cartKey: key,
        productId: parsed.productId,
        size: parsed.size,
        quantity: qty,
      });
    }

    if (parsedEntries.length === 0) {
      return [];
    }

    const products = await this.productModel
      .find({ id: { $in: Array.from(productIds) } })
      .select('id name image category new_price stock available variants')
      .lean();
    const byId = new Map(products.map((p) => [p.id, p]));

    const lines: EnrichedCartLine[] = [];
    for (const entry of parsedEntries) {
      const product = byId.get(entry.productId);
      if (!product) {
        lines.push({
          cartKey: entry.cartKey,
          productId: entry.productId,
          ...(entry.size ? { size: entry.size } : {}),
          name: `Product #${entry.productId}`,
          image: '',
          category: '',
          quantity: entry.quantity,
          unitPrice: 0,
          availableStock: 0,
          lineSubtotal: 0,
          available: false,
        });
        continue;
      }

      const hasVariants =
        Array.isArray(product.variants) && product.variants.length > 0;
      const variant =
        hasVariants && entry.size
          ? product.variants?.find((v) => v.size === entry.size)
          : undefined;
      const availableStock = variant
        ? variant.stock
        : hasVariants
          ? 0
          : (product.stock ?? 0);
      const isAvailable =
        Boolean(product.available) &&
        (!hasVariants || Boolean(variant)) &&
        availableStock > 0;

      lines.push({
        cartKey: entry.cartKey,
        productId: product.id,
        ...(entry.size ? { size: entry.size } : {}),
        ...(variant?.sku ? { sku: variant.sku } : {}),
        name: product.name,
        image: product.image,
        category: product.category,
        quantity: entry.quantity,
        unitPrice: product.new_price,
        availableStock,
        lineSubtotal: Math.round(product.new_price * entry.quantity * 100) / 100,
        available: isAvailable,
      });
    }

    return lines;
  }

  async getCart(userId: string) {
    const user = await this.userModel
      .findById(userId)
      .select('cartItems')
      .lean();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const cartItems = this.mapToObject(user.cartItems);
    const items = await this.enrichCart(cartItems);

    return {
      success: true,
      cartItems,
      items,
    };
  }

  async addItem(userId: string, dto: AddCartItemDto) {
    const product = await this.productModel
      .findOne({ id: dto.productId })
      .select('id name available stock variants')
      .lean();

    if (!product || !product.available) {
      throw new NotFoundException(
        `Available product with id ${dto.productId} not found`,
      );
    }

    const quantity = dto.quantity ?? 1;
    const hasVariants =
      Array.isArray(product.variants) && product.variants.length > 0;

    let normalizedSize: string | undefined;
    let availableStock = product.stock ?? 0;

    if (hasVariants) {
      if (!dto.size || !dto.size.trim()) {
        throw new BadRequestException(
          `Please select a size for "${product.name}".`,
        );
      }
      normalizedSize = normalizeSize(dto.size);
      if (!isValidSize(normalizedSize)) {
        throw new BadRequestException(`Invalid size "${dto.size}".`);
      }
      const matched = product.variants?.find((v) => v.size === normalizedSize);
      if (!matched) {
        throw new BadRequestException(
          `Size "${normalizedSize}" is not available for "${product.name}".`,
        );
      }
      availableStock = matched.stock;
      if (availableStock <= 0) {
        throw new ConflictException(
          `Size "${normalizedSize}" is out of stock for "${product.name}".`,
        );
      }
    } else if (dto.size && dto.size.trim()) {
      throw new BadRequestException(
        `Product #${product.id} ("${product.name}") does not support size variants.`,
      );
    } else if (availableStock <= 0) {
      throw new ConflictException(`"${product.name}" is currently out of stock.`);
    }

    const cartKey = buildCartKey(dto.productId, normalizedSize);

    const existingUser = await this.userModel
      .findById(userId)
      .select('cartItems');
    if (!existingUser) {
      throw new NotFoundException('User not found');
    }

    const currentQty = existingUser.cartItems?.get(cartKey) ?? 0;
    if (currentQty + quantity > availableStock) {
      const sizeNote = normalizedSize ? ` (Size ${normalizedSize})` : '';
      throw new ConflictException(
        `Only ${availableStock} unit(s) available for "${product.name}"${sizeNote}.`,
      );
    }

    const updatedUser = await this.userModel
      .findByIdAndUpdate(
        userId,
        { $inc: { [`cartItems.${cartKey}`]: quantity } },
        { new: true },
      )
      .select('cartItems')
      .lean();

    if (!updatedUser) {
      throw new NotFoundException('User not found');
    }

    const cartItems = this.mapToObject(updatedUser.cartItems);
    const items = await this.enrichCart(cartItems);

    return {
      success: true,
      cartItems,
      items,
    };
  }

  async removeItem(
    userId: string,
    rawKey: string,
    decrement: boolean,
    sizeQuery?: string,
  ) {
    const parsed = parseCartKey(rawKey);
    if (!parsed) {
      throw new BadRequestException(`Invalid cart item key "${rawKey}".`);
    }

    let finalKey: string;
    if (!parsed.size && sizeQuery && sizeQuery.trim()) {
      const normalized = normalizeSize(sizeQuery);
      if (!isValidSize(normalized)) {
        throw new BadRequestException(`Invalid size "${sizeQuery}".`);
      }
      finalKey = buildCartKey(parsed.productId, normalized);
    } else {
      finalKey = buildCartKey(parsed.productId, parsed.size);
    }

    const user = await this.userModel.findById(userId).select('cartItems');
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const currentQty = user.cartItems?.get(finalKey) ?? 0;
    if (currentQty === 0) {
      const cartItems = this.mapToObject(user.cartItems);
      return {
        success: true,
        cartItems,
        items: await this.enrichCart(cartItems),
      };
    }

    const fieldPath = `cartItems.${finalKey}`;
    const update =
      decrement && currentQty > 1
        ? { $inc: { [fieldPath]: -1 } }
        : { $unset: { [fieldPath]: '' } };

    const updatedUser = await this.userModel
      .findByIdAndUpdate(userId, update, { new: true })
      .select('cartItems')
      .lean();

    const cartItems = this.mapToObject(updatedUser?.cartItems);
    return {
      success: true,
      cartItems,
      items: await this.enrichCart(cartItems),
    };
  }

  async syncCart(userId: string, dto: SyncCartDto) {
    const candidates: Array<{
      productId: number;
      size?: string;
      quantity: number;
      rawRef: string;
    }> = [];

    if (Array.isArray(dto.items)) {
      for (const item of dto.items) {
        candidates.push({
          productId: item.productId,
          size: item.size ? normalizeSize(item.size) : undefined,
          quantity: item.quantity,
          rawRef: item.size
            ? `#${item.productId} (${normalizeSize(item.size)})`
            : `#${item.productId}`,
        });
      }
    }

    if (dto.cartItems && typeof dto.cartItems === 'object') {
      for (const [rawKey, rawQty] of Object.entries(dto.cartItems)) {
        const parsed = parseCartKey(rawKey);
        const qty = Number(rawQty);
        if (!parsed || !Number.isInteger(qty) || qty < 1) {
          continue;
        }
        candidates.push({
          productId: parsed.productId,
          size: parsed.size,
          quantity: Math.min(qty, 99),
          rawRef: rawKey,
        });
      }
    }

    const user = await this.userModel.findById(userId).select('cartItems');
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (candidates.length === 0) {
      const cartItems = this.mapToObject(user.cartItems);
      return {
        success: true,
        cartItems,
        items: await this.enrichCart(cartItems),
        skipped: [] as string[],
        clamped: [] as string[],
      };
    }

    const productIds = Array.from(new Set(candidates.map((c) => c.productId)));
    const products = await this.productModel
      .find({ id: { $in: productIds } })
      .select('id name available stock variants')
      .lean();
    const byId = new Map(products.map((p) => [p.id, p]));

    const setPayload: Record<string, number> = {};
    const skipped: string[] = [];
    const clamped: string[] = [];
    const pendingTotals = new Map<string, number>();

    for (const entry of candidates) {
      const product = byId.get(entry.productId);
      if (!product || !product.available) {
        skipped.push(entry.rawRef);
        continue;
      }

      const hasVariants =
        Array.isArray(product.variants) && product.variants.length > 0;
      let maxStock = product.stock ?? 0;

      if (hasVariants) {
        if (!entry.size || !isValidSize(entry.size)) {
          skipped.push(entry.rawRef);
          continue;
        }
        const matched = product.variants?.find((v) => v.size === entry.size);
        if (!matched || matched.stock <= 0) {
          skipped.push(entry.rawRef);
          continue;
        }
        maxStock = matched.stock;
      } else {
        if (entry.size) {
          skipped.push(entry.rawRef);
          continue;
        }
        if (maxStock <= 0) {
          skipped.push(entry.rawRef);
          continue;
        }
      }

      const key = buildCartKey(entry.productId, entry.size);
      const baseExisting = pendingTotals.has(key)
        ? (pendingTotals.get(key) ?? 0)
        : (user.cartItems?.get(key) ?? 0);
      const desired = baseExisting + entry.quantity;
      const finalQty = Math.min(desired, maxStock);

      if (finalQty < desired) {
        clamped.push(entry.rawRef);
      }
      if (finalQty > baseExisting) {
        pendingTotals.set(key, finalQty);
        setPayload[`cartItems.${key}`] = finalQty;
      }
    }

    let finalCartObj = this.mapToObject(user.cartItems);
    if (Object.keys(setPayload).length > 0) {
      const updated = await this.userModel
        .findByIdAndUpdate(userId, { $set: setPayload }, { new: true })
        .select('cartItems')
        .lean();
      finalCartObj = this.mapToObject(updated?.cartItems);
    }

    return {
      success: true,
      cartItems: finalCartObj,
      items: await this.enrichCart(finalCartObj),
      skipped,
      clamped,
    };
  }
}
