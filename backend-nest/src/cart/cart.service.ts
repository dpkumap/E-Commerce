import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../auth/schemas/user.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { AddCartItemDto } from './dto/add-cart-item.dto';

@Injectable()
export class CartService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
  ) {}

  private mapToObject(cartItems?: Map<string, number> | Record<string, number>) {
    if (!cartItems) {
      return {};
    }
    if (cartItems instanceof Map) {
      return Object.fromEntries(cartItems.entries());
    }
    return { ...cartItems };
  }

  async getCart(userId: string) {
    const user = await this.userModel
      .findById(userId)
      .select('cartItems')
      .lean();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return {
      success: true,
      cartItems: this.mapToObject(user.cartItems),
    };
  }

  async addItem(userId: string, dto: AddCartItemDto) {
    const product = await this.productModel
      .findOne({ id: dto.productId, available: true })
      .select('id')
      .lean();

    if (!product) {
      throw new NotFoundException(
        `Available product with id ${dto.productId} not found`,
      );
    }

    const quantity = dto.quantity ?? 1;
    const key = `cartItems.${dto.productId}`;

    const updatedUser = await this.userModel
      .findByIdAndUpdate(
        userId,
        { $inc: { [key]: quantity } },
        { new: true },
      )
      .select('cartItems')
      .lean();

    if (!updatedUser) {
      throw new NotFoundException('User not found');
    }

    return {
      success: true,
      cartItems: this.mapToObject(updatedUser.cartItems),
    };
  }

  async removeItem(userId: string, productId: number, decrement: boolean) {
    const user = await this.userModel.findById(userId).select('cartItems');
    if (!user) {
      throw new NotFoundException('User not found');
    }

    const key = String(productId);
    const currentQty = user.cartItems?.get(key) ?? 0;

    if (currentQty === 0) {
      return {
        success: true,
        cartItems: this.mapToObject(user.cartItems),
      };
    }

    const fieldPath = `cartItems.${productId}`;
    const update =
      decrement && currentQty > 1
        ? { $inc: { [fieldPath]: -1 } }
        : { $unset: { [fieldPath]: '' } };

    const updatedUser = await this.userModel
      .findByIdAndUpdate(userId, update, { new: true })
      .select('cartItems')
      .lean();

    return {
      success: true,
      cartItems: this.mapToObject(updatedUser?.cartItems),
    };
  }
}
