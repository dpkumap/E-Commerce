import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { Model, PipelineStage } from 'mongoose';
import { EmbeddingsService } from '../embeddings/embeddings.service';
import {
  buildProductEmbeddingText,
  ProductEmbeddingInput,
} from '../embeddings/product-embedding-text';
import { RedisService } from '../redis/redis.service';
import { CatalogQueryDto, CatalogSortMode } from './dto/catalog-query.dto';
import { CreateProductDto } from './dto/create-product.dto';
import { QueryProductsDto } from './dto/query-products.dto';
import { SemanticSearchDto } from './dto/semantic-search.dto';
import { UpdateProductDto } from './dto/update-product.dto';
import { applyGarmentHybridRanking } from './garment-hybrid-ranker';
import { deduplicateProductsByName } from './product-dedup';
import { normalizeAndValidateVariants } from './product-variants.util';
import { parseSearchQuery } from './search-query-parser';
import { Counter, CounterDocument } from './schemas/counter.schema';
import {
  Product,
  ProductDocument,
  ProductVariant,
  SizeType,
} from './schemas/product.schema';

export interface SemanticSearchResultItem {
  _id: unknown;
  id: number;
  name: string;
  image: string;
  images?: string[];
  category: string;
  new_price: number;
  old_price: number;
  date?: Date;
  available: boolean;
  description?: string;
  tags?: string[];
  stock?: number;
  sizeType?: SizeType;
  variants?: ProductVariant[];
  score?: number | null;
}

const MAX_GALLERY_IMAGES = 6;

const PRODUCT_COUNTER_ID = 'productId';
const SEARCHABLE_FIELDS: ReadonlyArray<keyof UpdateProductDto> = [
  'name',
  'category',
  'new_price',
  'description',
  'tags',
  'variants',
  'stock',
];

@Injectable()
export class ProductsService implements OnModuleInit {
  private readonly logger = new Logger(ProductsService.name);
  private readonly vectorIndexName: string;
  private readonly searchScoreDrop: number;
  private readonly searchMinScore: number;

  constructor(
    @InjectModel(Product.name)
    private readonly productModel: Model<ProductDocument>,
    @InjectModel(Counter.name)
    private readonly counterModel: Model<CounterDocument>,
    private readonly embeddingsService: EmbeddingsService,
    private readonly configService: ConfigService,
    private readonly redisService: RedisService,
  ) {
    this.vectorIndexName = this.configService.get<string>(
      'ATLAS_VECTOR_INDEX_NAME',
      'product_vector_index',
    );
    this.searchScoreDrop = this.configService.get<number>(
      'SEARCH_SCORE_DROP',
      0.025,
    );
    this.searchMinScore = this.configService.get<number>(
      'SEARCH_MIN_SCORE',
      0.8,
    );
  }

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

  private async tryGenerateProductEmbedding(
    productId: number,
    input: ProductEmbeddingInput,
    context: 'create' | 'update',
  ): Promise<number[] | undefined> {
    if (!this.embeddingsService.isConfigured()) {
      this.logger.warn(
        `Skipping embedding generation on product ${context} (id=${productId}): GEMINI_API_KEY is not configured.`,
      );
      return undefined;
    }

    try {
      const text = buildProductEmbeddingText(input);
      return await this.embeddingsService.embedText(text, 'document', {
        title: input.name,
      });
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error';
      this.logger.warn(
        `Failed to refresh embedding on product ${context} (id=${productId}); product write will still proceed. Reason: ${detail}`,
      );
      return undefined;
    }
  }

  private deduplicateImages(urls: string[]): string[] {
    const clean: string[] = [];
    const seen = new Set<string>();
    for (const raw of urls) {
      const trimmed = typeof raw === 'string' ? raw.trim() : '';
      if (!trimmed || seen.has(trimmed)) continue;
      seen.add(trimmed);
      clean.push(trimmed);
      if (clean.length >= MAX_GALLERY_IMAGES) break;
    }
    return clean;
  }

  private withNormalizedGallery<T extends { image?: string; images?: string[]; embedding?: unknown }>(
    product: T,
  ): Omit<T, 'embedding'> & { images: string[] } {
    const copy = { ...product };
    delete copy.embedding;
    const rawGallery =
      Array.isArray(copy.images) && copy.images.length > 0
        ? copy.images
        : copy.image
          ? [copy.image]
          : [];
    const images = this.deduplicateImages(rawGallery);
    return {
      ...copy,
      images,
    };
  }

  async findAll(query: QueryProductsDto) {
    const filter: Record<string, unknown> = {};
    if (query.category) filter.category = query.category;
    if (typeof query.available === 'boolean') {
      filter.available = query.available;
    }
    if (Array.isArray(query.ids) && query.ids.length > 0) {
      filter.id = { $in: query.ids };
    }
    const list = await this.productModel.find(filter).sort({ date: -1 }).lean();
    return list.map((p) => this.withNormalizedGallery(p));
  }

  async findCatalogPage(query: CatalogQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 12;
    const sortMode: CatalogSortMode = query.sort ?? 'newest';
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = {
      available: typeof query.available === 'boolean' ? query.available : true,
    };
    if (query.category) {
      filter.category = query.category;
    }

    const sortSpec: Record<string, 1 | -1> =
      sortMode === 'price-asc'
        ? { new_price: 1, date: -1 }
        : sortMode === 'price-desc'
          ? { new_price: -1, date: -1 }
          : { date: -1, id: -1 };

    const [list, total, cheapest] = await Promise.all([
      this.productModel
        .find(filter)
        .select('-embedding -description')
        .sort(sortSpec)
        .skip(skip)
        .limit(limit)
        .lean(),
      this.productModel.countDocuments(filter),
      this.productModel
        .findOne(filter)
        .sort({ new_price: 1 })
        .select({ new_price: 1, _id: 0 })
        .lean(),
    ]);

    const items = list.map((p) => this.withNormalizedGallery(p));
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
      items,
      page,
      limit,
      total,
      totalPages,
      hasMore: page < totalPages,
      minPrice: cheapest ? cheapest.new_price : null,
    };
  }

  async getSuggestions(rawQuery: string) {
    const trimmed = rawQuery.trim();
    if (trimmed.length < 2) {
      return { suggestions: [], products: [] };
    }

    const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(escaped, 'i');

    const matches = await this.productModel
      .find({
        available: true,
        $or: [{ name: regex }, { tags: regex }, { category: regex }],
      })
      .select({ id: 1, name: 1, category: 1, image: 1, new_price: 1, tags: 1, _id: 0 })
      .sort({ date: -1 })
      .limit(12)
      .lean();

    const suggestionMap = new Map<
      string,
      { label: string; query: string; category?: string }
    >();
    const lowerQuery = trimmed.toLowerCase();

    // Prioritize matching tags for clean retail autocomplete phrases (e.g., "casual shirt").
    for (const item of matches) {
      for (const rawTag of item.tags ?? []) {
        const tag = rawTag.trim();
        const tagLower = tag.toLowerCase();
        if (!tag || !tagLower.includes(lowerQuery)) continue;
        if (!suggestionMap.has(tagLower)) {
          suggestionMap.set(tagLower, {
            label: tag.replace(/\b\w/g, (c) => c.toUpperCase()),
            query: tag,
          });
        }
        if (suggestionMap.size >= 6) break;
      }
      if (suggestionMap.size >= 6) break;
    }

    // Fill remaining slots with matching product names.
    if (suggestionMap.size < 6) {
      for (const item of matches) {
        const nameLower = item.name.toLowerCase();
        if (!suggestionMap.has(nameLower)) {
          suggestionMap.set(nameLower, {
            label: item.name,
            query: item.name,
            category: item.category,
          });
        }
        if (suggestionMap.size >= 6) break;
      }
    }

    return {
      suggestions: Array.from(suggestionMap.values()).slice(0, 6),
      products: matches.slice(0, 4).map((item) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        image: item.image,
        new_price: item.new_price,
      })),
    };
  }

  async findNewCollections() {
    const list = await this.productModel
      .find({ available: true })
      .sort({ date: -1 })
      .limit(8)
      .lean();
    return list.map((p) => this.withNormalizedGallery(p));
  }

  async findPopularInMen() {
    const list = await this.productModel
      .find({ category: 'men', available: true })
      .sort({ date: -1 })
      .limit(4)
      .lean();
    return list.map((p) => this.withNormalizedGallery(p));
  }

  async semanticSearch(
    dto: SemanticSearchDto,
    options: { applyScoreFilter?: boolean; extractFilters?: boolean } = {},
  ) {
    const applyScoreFilter = options.applyScoreFilter ?? true;
    const extractFilters = options.extractFilters ?? true;

    if (
      dto.minPrice !== undefined &&
      dto.maxPrice !== undefined &&
      dto.minPrice > dto.maxPrice
    ) {
      throw new BadRequestException(
        'minPrice cannot be greater than maxPrice.',
      );
    }

    const parsed = extractFilters
      ? parseSearchQuery(dto.q)
      : { cleanedQuery: dto.q.trim() };

    // Explicit query params always take precedence over natural-language extracted filters.
    const effectiveCategory = dto.category ?? parsed.category;
    let effectiveMinPrice = dto.minPrice ?? parsed.minPrice;
    let effectiveMaxPrice = dto.maxPrice ?? parsed.maxPrice;

    // Guard against an explicit bound contradicting an extracted bound (e.g. explicit maxPrice < extracted minPrice).
    if (
      effectiveMinPrice !== undefined &&
      effectiveMaxPrice !== undefined &&
      effectiveMinPrice > effectiveMaxPrice
    ) {
      if (dto.minPrice !== undefined) {
        effectiveMaxPrice = dto.maxPrice;
      } else {
        effectiveMinPrice = dto.minPrice;
      }
    }

    const appliedFilters: {
      category?: string;
      minPrice?: number;
      maxPrice?: number;
    } = {};
    if (effectiveCategory) appliedFilters.category = effectiveCategory;
    if (effectiveMinPrice !== undefined) {
      appliedFilters.minPrice = effectiveMinPrice;
    }
    if (effectiveMaxPrice !== undefined) {
      appliedFilters.maxPrice = effectiveMaxPrice;
    }

    const limit = dto.limit ?? 8;
    const fetchLimit = Math.min(Math.max(limit * 3, 18), 50);
    const numCandidates = Math.max(fetchLimit * 5, 50);
    const queryVector = await this.embeddingsService.embedText(
      parsed.cleanedQuery,
      'query',
    );

    const vectorFilter: Record<string, unknown> = { available: true };
    if (dto.inStockOnly === true) {
      vectorFilter.stock = { $gt: 0 };
    }
    if (effectiveCategory) {
      vectorFilter.category = effectiveCategory;
    }
    if (effectiveMinPrice !== undefined || effectiveMaxPrice !== undefined) {
      const priceFilter: Record<string, number> = {};
      if (effectiveMinPrice !== undefined) {
        priceFilter.$gte = effectiveMinPrice;
      }
      if (effectiveMaxPrice !== undefined) {
        priceFilter.$lte = effectiveMaxPrice;
      }
      vectorFilter.new_price = priceFilter;
    }

    const pipeline: PipelineStage[] = [
      {
        $vectorSearch: {
          index: this.vectorIndexName,
          path: 'embedding',
          queryVector,
          numCandidates,
          limit: fetchLimit,
          filter: vectorFilter,
        },
      },
      {
        // Inclusion projection matches standard product endpoints (_id included)
        // and guarantees `embedding` is never returned.
        $project: {
          _id: 1,
          id: 1,
          name: 1,
          image: 1,
          images: 1,
          category: 1,
          new_price: 1,
          old_price: 1,
          date: 1,
          available: 1,
          description: 1,
          tags: 1,
          stock: 1,
          sizeType: 1,
          variants: 1,
          score: { $meta: 'vectorSearchScore' },
        },
      },
    ];

    try {
      const rawResults =
        await this.productModel.aggregate<SemanticSearchResultItem>(pipeline);

      let results = deduplicateProductsByName(rawResults);

      if (applyScoreFilter && results.length > 0) {
        results = applyGarmentHybridRanking(parsed.cleanedQuery, results, {
          minScore: this.searchMinScore,
          scoreDrop: this.searchScoreDrop,
        });
      }

      const finalResults = results
        .slice(0, limit)
        .map((item) => this.withNormalizedGallery(item));

      return {
        query: dto.q,
        count: finalResults.length,
        appliedFilters,
        results: finalResults,
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? Number((error as { code?: unknown }).code)
          : undefined;

      this.logger.error(
        `Atlas $vectorSearch failed (index=${this.vectorIndexName}, code=${code ?? 'n/a'}): ${message}`,
      );

      const lowerMsg = message.toLowerCase();
      if (
        code === 291 ||
        code === 40324 ||
        lowerMsg.includes('index') ||
        lowerMsg.includes('vectorsearch') ||
        lowerMsg.includes('dimension') ||
        lowerMsg.includes('atlas')
      ) {
        throw new ServiceUnavailableException(
          `Vector search index "${this.vectorIndexName}" is unavailable or misconfigured. Ensure it exists on collection "products", is Active, matches numDimensions=${this.embeddingsService.getDimensions()}, and includes filter mappings for "available", "category", "new_price", and "stock".`,
        );
      }

      throw error;
    }
  }

  async findByNumericId(id: number) {
    const product = await this.productModel.findOne({ id }).lean();
    if (!product) {
      throw new NotFoundException(`Product with id ${id} not found`);
    }
    return this.withNormalizedGallery(product);
  }

  async create(dto: CreateProductDto) {
    const id = await this.getNextProductId();
    const name = dto.name.trim();
    const normalizedGallery =
      Array.isArray(dto.images) && dto.images.length > 0
        ? this.deduplicateImages(dto.images)
        : this.deduplicateImages([dto.image]);
    const image = normalizedGallery[0] ?? dto.image.trim();
    const description = dto.description?.trim();
    const tags = dto.tags?.map((tag) => tag.trim()).filter(Boolean) ?? [];

    let variants: ProductVariant[] = [];
    let stock = dto.stock ?? 10;
    if (Array.isArray(dto.variants) && dto.variants.length > 0) {
      const checked = normalizeAndValidateVariants(dto.variants);
      variants = checked.variants;
      stock = checked.totalStock;
    }

    const embedding = await this.tryGenerateProductEmbedding(
      id,
      {
        name,
        category: dto.category,
        new_price: dto.new_price,
        description,
        tags,
        variants,
      },
      'create',
    );

    const product = await this.productModel.create({
      id,
      name,
      image,
      images: normalizedGallery,
      category: dto.category,
      new_price: dto.new_price,
      old_price: dto.old_price,
      available: dto.available ?? true,
      description,
      tags,
      stock,
      ...(dto.sizeType ? { sizeType: dto.sizeType } : {}),
      variants,
      ...(embedding ? { embedding } : {}),
    });

    const obj = product.toObject();
    await this.redisService.bumpCatalogVersion();
    return this.withNormalizedGallery(obj);
  }

  async update(id: number, dto: UpdateProductDto) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException('No update fields provided');
    }

    const existing = await this.productModel.findOne({ id }).lean();
    if (!existing) {
      throw new NotFoundException(`Product with id ${id} not found`);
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

    if (dto.images !== undefined) {
      const normalizedGallery = this.deduplicateImages(dto.images);
      if (normalizedGallery.length === 0) {
        throw new BadRequestException('Product must have at least one image.');
      }
      updatePayload.images = normalizedGallery;
      updatePayload.image = normalizedGallery[0];
    } else if (dto.image !== undefined) {
      const nextPrimary = dto.image.trim();
      updatePayload.image = nextPrimary;
      const existingGallery = Array.isArray(existing.images)
        ? existing.images
        : [];
      updatePayload.images = this.deduplicateImages([
        nextPrimary,
        ...existingGallery,
      ]);
    }

    if (dto.variants !== undefined) {
      if (dto.variants.length > 0) {
        const checked = normalizeAndValidateVariants(dto.variants);
        updatePayload.variants = checked.variants;
        // Server always rolls up top-level stock from variants.
        updatePayload.stock = checked.totalStock;
      } else {
        updatePayload.variants = [];
        // Switching back to single-stock mode: accept explicit stock or keep existing value.
        if (dto.stock !== undefined) {
          updatePayload.stock = dto.stock;
        } else {
          delete updatePayload.stock;
        }
      }
    } else if (
      Array.isArray(existing.variants) &&
      existing.variants.length > 0
    ) {
      // Never overwrite rolled-up variant stock when variants array is omitted.
      delete updatePayload.stock;
    }

    const shouldRefreshEmbedding = SEARCHABLE_FIELDS.some(
      (field) => dto[field] !== undefined,
    );

    if (shouldRefreshEmbedding) {
      const mergedInput: ProductEmbeddingInput = {
        name: (updatePayload.name as string | undefined) ?? existing.name,
        category:
          (updatePayload.category as ProductEmbeddingInput['category']) ??
          existing.category,
        new_price:
          (updatePayload.new_price as number | undefined) ?? existing.new_price,
        description:
          (updatePayload.description as string | undefined) ??
          existing.description,
        tags: (updatePayload.tags as string[] | undefined) ?? existing.tags,
        variants:
          (updatePayload.variants as ProductVariant[] | undefined) ??
          existing.variants,
      };

      const embedding = await this.tryGenerateProductEmbedding(
        id,
        mergedInput,
        'update',
      );
      if (embedding) {
        updatePayload.embedding = embedding;
      }
    }

    const updated = await this.productModel
      .findOneAndUpdate(
        { id },
        { $set: updatePayload },
        { new: true, runValidators: true },
      )
      .lean();

    if (!updated) {
      throw new NotFoundException(`Product with id ${id} not found`);
    }

    await this.redisService.bumpCatalogVersion();
    return this.withNormalizedGallery(updated);
  }

  async remove(id: number) {
    const deleted = await this.productModel.findOneAndDelete({ id }).lean();
    if (!deleted) {
      throw new NotFoundException(`Product with id ${id} not found`);
    }
    await this.redisService.bumpCatalogVersion();
    return {
      success: true,
      id: deleted.id,
      name: deleted.name,
    };
  }
}
