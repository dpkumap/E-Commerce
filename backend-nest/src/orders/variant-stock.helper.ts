import { Logger } from '@nestjs/common';
import { Model } from 'mongoose';
import { ProductDocument } from '../products/schemas/product.schema';

export interface StockLineItem {
  productId: number;
  size?: string;
  quantity: number;
}

export async function reserveOneItemStock(
  productModel: Pick<Model<ProductDocument>, 'findOneAndUpdate'>,
  item: StockLineItem,
) {
  if (item.size) {
    return productModel
      .findOneAndUpdate(
        {
          id: item.productId,
          available: true,
          variants: {
            $elemMatch: { size: item.size, stock: { $gte: item.quantity } },
          },
        },
        { $inc: { 'variants.$.stock': -item.quantity, stock: -item.quantity } },
        { new: true },
      )
      .lean();
  }

  // Legacy single-stock product (only match when variants array is absent/empty).
  return productModel
    .findOneAndUpdate(
      {
        id: item.productId,
        available: true,
        'variants.0': { $exists: false },
        stock: { $gte: item.quantity },
      },
      { $inc: { stock: -item.quantity } },
      { new: true },
    )
    .lean();
}

export async function releaseOneItemStock(
  productModel: Pick<Model<ProductDocument>, 'updateOne' | 'findOne'>,
  item: StockLineItem,
  logger: Pick<Logger, 'warn' | 'error'>,
): Promise<boolean> {
  if (item.size) {
    const res = await productModel.updateOne(
      { id: item.productId, 'variants.size': item.size },
      { $inc: { 'variants.$.stock': item.quantity, stock: item.quantity } },
    );
    if (res.matchedCount > 0) {
      return true;
    }

    // Admin removed this size or switched back to single-stock while the order was pending.
    const fallback = await productModel.updateOne(
      { id: item.productId, 'variants.0': { $exists: false } },
      { $inc: { stock: item.quantity } },
    );
    if (fallback.matchedCount > 0) {
      logger.warn(
        `Variant "${item.size}" missing on product #${item.productId} (switched to single-stock); restored ${item.quantity} to top-level stock.`,
      );
      return true;
    }

    logger.warn(
      `MANUAL_REVIEW: Could not restore stock for product #${item.productId} size "${item.size}" (qty=${item.quantity}); variant no longer exists while product still uses variants.`,
    );
    return false;
  }

  const res = await productModel.updateOne(
    { id: item.productId, 'variants.0': { $exists: false } },
    { $inc: { stock: item.quantity } },
  );
  if (res.matchedCount === 0) {
    logger.warn(
      `MANUAL_REVIEW: Could not restore legacy stock for product #${item.productId} (qty=${item.quantity}); product may have switched to variants or been deleted.`,
    );
    return false;
  }
  return true;
}
