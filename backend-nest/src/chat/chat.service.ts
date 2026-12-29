import { createHash } from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import {
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ProductsService } from '../products/products.service';
import { RedisService } from '../redis/redis.service';
import {
  buildChatContents,
  CHAT_SYSTEM_INSTRUCTION,
  RetrievedProduct,
} from './chat-prompt';
import { ChatStreamDto } from './dto/chat-stream.dto';

export interface ChatSourceSummary {
  id: number;
  name: string;
  image: string;
  category: string;
  new_price: number;
  old_price: number;
  stock: number;
  score: number | null;
}

export interface CachedChatResponse {
  sources: ChatSourceSummary[];
  reply: string;
  model: string;
}

export interface PreparedChatTurn {
  cacheKey: string | null;
  cached: CachedChatResponse | null;
  sources: ChatSourceSummary[];
  retrievedProducts: RetrievedProduct[];
  model: string;
}

@Injectable()
export class ChatService {
  private readonly logger = new Logger(ChatService.name);
  private readonly apiKey: string;
  private readonly textModel: string;
  private readonly cacheTtlSec: number;
  private readonly topK: number;
  private client: GoogleGenAI | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly productsService: ProductsService,
    private readonly redisService: RedisService,
  ) {
    this.apiKey = (this.configService.get<string>('GEMINI_API_KEY') ?? '').trim();
    this.textModel = this.configService.get<string>(
      'GEMINI_TEXT_MODEL',
      'gemini-3.5-flash-lite',
    );
    this.cacheTtlSec = this.configService.get<number>('CHAT_CACHE_TTL_SEC', 900);
    this.topK = this.configService.get<number>('CHAT_TOP_K', 5);

    if (this.apiKey) {
      this.client = new GoogleGenAI({ apiKey: this.apiKey });
    } else {
      this.logger.warn(
        'GEMINI_API_KEY is not configured; POST /api/chat/stream will return 503 until set.',
      );
    }
  }

  private assertConfigured(): GoogleGenAI {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'CrownMode AI assistant is unavailable because GEMINI_API_KEY is not configured.',
      );
    }
    return this.client;
  }

  private isCacheable(dto: ChatStreamDto): boolean {
    return !dto.history || dto.history.length === 0;
  }

  private async buildCacheKey(dto: ChatStreamDto): Promise<string> {
    const version = await this.redisService.getCatalogVersion();
    const normalizedMessage = dto.message
      .trim()
      .toLowerCase()
      .replace(/\s+/g, ' ');
    const fingerprint = [
      normalizedMessage,
      dto.category ?? '',
      dto.maxPrice ?? '',
      this.topK,
      this.textModel,
    ].join('|');
    const hash = createHash('sha256').update(fingerprint).digest('hex');
    return `chat:v${version}:${hash}`;
  }

  async prepareTurn(dto: ChatStreamDto): Promise<PreparedChatTurn> {
    this.assertConfigured();

    let cacheKey: string | null = null;
    if (this.isCacheable(dto)) {
      cacheKey = await this.buildCacheKey(dto);
      const cached = await this.redisService.getJson<CachedChatResponse>(
        cacheKey,
      );
      if (cached) {
        return {
          cacheKey,
          cached,
          sources: cached.sources,
          retrievedProducts: [],
          model: cached.model,
        };
      }
    }

    const candidateLimit = Math.min(Math.max(this.topK * 3, 15), 25);
    const searchResult = await this.productsService.semanticSearch({
      q: dto.message,
      category: dto.category,
      maxPrice: dto.maxPrice,
      limit: candidateLimit,
      inStockOnly: true,
    });

    const rawCandidates = searchResult.results as RetrievedProduct[];

    // Deduplicate by normalized product name, keeping the highest vector score per name.
    const bestByName = new Map<string, RetrievedProduct>();
    for (const product of rawCandidates) {
      const key = product.name.trim().toLowerCase();
      const existing = bestByName.get(key);
      const currentScore =
        typeof product.score === 'number' ? product.score : -Infinity;
      const existingScore =
        existing && typeof existing.score === 'number'
          ? existing.score
          : -Infinity;
      if (!existing || currentScore > existingScore) {
        bestByName.set(key, product);
      }
    }

    const retrievedProducts = Array.from(bestByName.values())
      .sort((a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity))
      .slice(0, this.topK);

    const sources: ChatSourceSummary[] = retrievedProducts.map((p) => ({
      id: p.id,
      name: p.name,
      image: p.image,
      category: p.category,
      new_price: p.new_price,
      old_price: p.old_price,
      stock: p.stock ?? 0,
      score: typeof p.score === 'number' ? p.score : null,
    }));

    const scoreSummary = sources
      .map((s) => `#${s.id}:${s.score !== null ? s.score.toFixed(3) : 'n/a'}`)
      .join(', ');
    this.logger.debug(
      `Chat retrieval (candidates=${rawCandidates.length}, unique=${bestByName.size}, limit=${this.topK}, inStockOnly=true) [${scoreSummary || 'none'}]`,
    );

    return {
      cacheKey,
      cached: null,
      sources,
      retrievedProducts,
      model: this.textModel,
    };
  }

  async generateStream(
    dto: ChatStreamDto,
    retrievedProducts: RetrievedProduct[],
    abortSignal: AbortSignal,
  ) {
    const client = this.assertConfigured();
    const contents = buildChatContents(
      dto.history,
      dto.message,
      retrievedProducts,
    );

    return client.models.generateContentStream({
      model: this.textModel,
      contents,
      config: {
        systemInstruction: CHAT_SYSTEM_INSTRUCTION,
        temperature: 0.3,
        abortSignal,
      },
    });
  }

  async saveToCache(
    cacheKey: string,
    payload: CachedChatResponse,
  ): Promise<void> {
    await this.redisService.setJson(cacheKey, payload, this.cacheTtlSec);
  }
}
