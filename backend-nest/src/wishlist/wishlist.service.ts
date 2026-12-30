import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../auth/schemas/user.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { AddWishlistItemDto, SyncWishlistDto } from './dto/wishlist.dto';

const MAX_WISHLIST_ITEMS = 50;

@Injectable()
export class WishlistService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
  ) {}

  private serializeProduct(p: {
    id: number;
    name: string;
    image: string;
    category: string;
    new_price: number;
    old_price: number;
    stock: number;
    available: boolean;
  }) {
    return {
      id: p.id,
      name: p.name,
      image: p.image,
      category: p.category,
      new_price: p.new_price,
      old_price: p.old_price,
      stock: p.stock ?? 0,
      available: Boolean(p.available),
    };
  }

  private async hydrateOrdered(ids: number[]) {
    if (ids.length === 0) {
      return { productIds: [] as number[], items: [] };
    }

    const products = await this.productModel
      .find({ id: { $in: ids } })
      .select('id name image category new_price old_price stock available')
      .lean();

    const byId = new Map(products.map((p) => [p.id, p]));
    // Newest-added IDs live at the end of user.wishlist; return newest-first.
    const newestFirstIds = [...ids].reverse();
    const validIds: number[] = [];
    const items: ReturnType<WishlistService['serializeProduct']>[] = [];
    const seen = new Set<number>();

    for (const id of newestFirstIds) {
      if (seen.has(id)) continue;
      seen.add(id);
      const match = byId.get(id);
      if (match) {
        validIds.push(id);
        items.push(this.serializeProduct(match));
      }
    }

    return { productIds: validIds, items };
  }

  async getWishlist(userId: string) {
    const user = await this.userModel
      .findById(userId)
      .select('wishlist')
      .lean();
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const rawIds = Array.isArray(user.wishlist) ? user.wishlist : [];
    const { productIds, items } = await this.hydrateOrdered(rawIds);

    return {
      success: true,
      productIds,
      items,
    };
  }

  async addItem(userId: string, dto: AddWishlistItemDto) {
    const product = await this.productModel
      .findOne({ id: dto.productId })
      .select('id')
      .lean();
    if (!product) {
      throw new NotFoundException(`Product with id ${dto.productId} not found`);
    }

    // Atomic cap + idempotency guard: allow if already present OR array has fewer than 50 elements.
    const updated = await this.userModel
      .findOneAndUpdate(
        {
          _id: userId,
          $or: [
            { wishlist: dto.productId },
            { [`wishlist.${MAX_WISHLIST_ITEMS - 1}`]: { $exists: false } },
          ],
        },
        { $addToSet: { wishlist: dto.productId } },
        { new: true },
      )
      .select('wishlist')
      .lean();

    if (!updated) {
      const exists = await this.userModel.exists({ _id: userId });
      if (!exists) {
        throw new NotFoundException('User not found');
      }
      throw new BadRequestException(
        `Wishlist limit of ${MAX_WISHLIST_ITEMS} items reached.`,
      );
    }

    const productIds = Array.isArray(updated.wishlist)
      ? [...updated.wishlist].reverse()
      : [];

    return {
      success: true,
      productIds,
    };
  }

  async removeItem(userId: string, productId: number) {
    if (!Number.isInteger(productId) || productId < 1) {
      throw new BadRequestException('productId must be a positive integer');
    }

    const updated = await this.userModel
      .findByIdAndUpdate(
        userId,
        { $pull: { wishlist: productId } },
        { new: true },
      )
      .select('wishlist')
      .lean();

    if (!updated) {
      throw new NotFoundException('User not found');
    }

    const productIds = Array.isArray(updated.wishlist)
      ? [...updated.wishlist].reverse()
      : [];

    return {
      success: true,
      productIds,
    };
  }

  async syncWishlist(userId: string, dto: SyncWishlistDto) {
    const user = await this.userModel
      .findById(userId)
      .select('wishlist')
      .lean();
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const existingIds = Array.isArray(user.wishlist) ? user.wishlist : [];
    const existingSet = new Set(existingIds);

    const uniqueCandidates: number[] = [];
    const seen = new Set<number>();
    for (const id of dto.productIds) {
      if (!seen.has(id)) {
        seen.add(id);
        uniqueCandidates.push(id);
      }
    }

    if (uniqueCandidates.length === 0) {
      const hydrated = await this.hydrateOrdered(existingIds);
      return {
        success: true,
        productIds: hydrated.productIds,
        items: hydrated.items,
        skippedCount: 0,
      };
    }

    const existingProducts = await this.productModel
      .find({ id: { $in: uniqueCandidates } })
      .select('id')
      .lean();
    const validProductSet = new Set(existingProducts.map((p) => p.id));

    const remainingSlots = Math.max(0, MAX_WISHLIST_ITEMS - existingSet.size);
    const toAdd: number[] = [];
    let skippedCount = 0;

    for (const id of uniqueCandidates) {
      if (existingSet.has(id)) {
        continue;
      }
      if (!validProductSet.has(id)) {
        skippedCount += 1;
        continue;
      }
      if (toAdd.length < remainingSlots) {
        toAdd.push(id);
      } else {
        skippedCount += 1;
      }
    }

    let finalRawIds = existingIds;
    if (toAdd.length > 0) {
      const updated = await this.userModel
        .findByIdAndUpdate(
          userId,
          { $addToSet: { wishlist: { $each: toAdd } } },
          { new: true },
        )
        .select('wishlist')
        .lean();
      finalRawIds = Array.isArray(updated?.wishlist)
        ? updated.wishlist
        : existingIds;
    }

    const hydrated = await this.hydrateOrdered(finalRawIds);

    return {
      success: true,
      productIds: hydrated.productIds,
      items: hydrated.items,
      skippedCount,
    };
  }
}
