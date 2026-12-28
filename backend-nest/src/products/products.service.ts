import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { Counter, CounterDocument } from './schemas/counter.schema';
import { Product, ProductDocument } from './schemas/product.schema';

const PRODUCT_COUNTER_ID = 'productId';

@Injectable()
export class ProductsService implements OnModuleInit {
  private readonly logger = new Logger(ProductsService.name);

  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(Counter.name)
    private readonly counterModel: Model<CounterDocument>,
  ) {}

  async onModuleInit(): Promise<void> {
    await this.seedProductCounter();
  }

  // Idempotent seed: uses $max so an existing higher seq is never overwritten.
  private async seedProductCounter(): Promise<void> {
    const highest = await this.productModel
      .findOne({})
      .sort({ id: -1 })
      .select('id')
      .lean();

    const maxId = highest?.id ?? 0;

    await this.counterModel.findOneAndUpdate(
      { _id: PRODUCT_COUNTER_ID },
      { $max: { seq: maxId } },
      { upsert: true, new: true },
    );

    this.logger.log(`Product ID counter ensured at >= ${maxId}`);
  }

  private async getNextProductId(): Promise<number> {
    const counter = await this.counterModel.findOneAndUpdate(
      { _id: PRODUCT_COUNTER_ID },
      { $inc: { seq: 1 } },
      { upsert: true, new: true },
    );
    return counter.seq;
  }

  async findAll(query: QueryProductsDto) {
    const filter = query.category ? { category: query.category } : {};
    return this.productModel
      .find(filter)
      .sort({ date: -1 })
      .lean();
  }

  async findNewCollections() {
    return this.productModel
      .find({ available: true })
      .sort({ date: -1 })
      .limit(8)
      .lean();
  }

  async findPopularInMen() {
    return this.productModel
      .find({ category: 'men', available: true })
      .sort({ date: -1 })
      .limit(4)
      .lean();
  }

  async findByNumericId(id: number) {
    const product = await this.productModel.findOne({ id }).lean();
    if (!product) {
      throw new NotFoundException(`Product with id ${id} not found`);
    }
    return product;
  }

  async create(dto: CreateProductDto) {
    const id = await this.getNextProductId();
    const product = await this.productModel.create({
      id,
      name: dto.name.trim(),
      image: dto.image.trim(),
      category: dto.category,
      new_price: dto.new_price,
      old_price: dto.old_price,
      available: dto.available ?? true,
      description: dto.description?.trim(),
      tags: dto.tags?.map((tag) => tag.trim()).filter(Boolean) ?? [],
      stock: dto.stock ?? 10,
    });

    const obj = product.toObject();
    delete obj.embedding;
    return obj;
  }

  async update(id: number, dto: UpdateProductDto) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('No update fields provided');
    }

    const updatePayload: Record<string, unknown> = { ...dto };
    if (typeof dto.name === 'string') {
      updatePayload.name = dto.name.trim();
    }
    if (typeof dto.description === 'string') {
      updatePayload.description = dto.description.trim();
    }
    if (Array.isArray(dto.tags)) {
      updatePayload.tags = dto.tags.map((tag) => tag.trim()).filter(Boolean);
    }

    const updated = await this.productModel
      .findOneAndUpdate({ id }, { $set: updatePayload }, { new: true, runValidators: true })
      .lean();

    if (!updated) {
      throw new NotFoundException(`Product with id ${id} not found`);
    }

    return updated;
  }

  async remove(id: number) {
    const deleted = await this.productModel.findOneAndDelete({ id }).lean();
    if (!deleted) {
      throw new NotFoundException(`Product with id ${id} not found`);
    }
    return {
      success: true,
      id: deleted.id,
      name: deleted.name,
    };
  }
}
