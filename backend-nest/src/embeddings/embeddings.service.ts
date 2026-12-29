import { GoogleGenAI } from '@google/genai';
import {
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type EmbeddingPurpose = 'document' | 'query';

@Injectable()
export class EmbeddingsService {
  private readonly logger = new Logger(EmbeddingsService.name);
  private readonly apiKey: string;
  private readonly model: string;
  private readonly dimensions: number;
  private client: GoogleGenAI | null = null;

  constructor(private readonly configService: ConfigService) {
    this.apiKey = (this.configService.get<string>('GEMINI_API_KEY') ?? '').trim();
    this.model = this.configService.get<string>(
      'GEMINI_EMBEDDING_MODEL',
      'gemini-embedding-001',
    );
    this.dimensions = this.configService.get<number>(
      'GEMINI_EMBEDDING_DIMENSIONS',
      768,
    );

    if (this.apiKey) {
      this.client = new GoogleGenAI({ apiKey: this.apiKey });
    } else {
      this.logger.warn(
        'GEMINI_API_KEY is not configured; semantic search and auto-embedding are disabled until set.',
      );
    }
  }

  isConfigured(): boolean {
    return this.client !== null;
  }

  getDimensions(): number {
    return this.dimensions;
  }

  getModel(): string {
    return this.model;
  }

  async embedText(
    text: string,
    purpose: EmbeddingPurpose,
    options?: { title?: string },
  ): Promise<number[]> {
    if (!this.client) {
      throw new ServiceUnavailableException(
        'Gemini embeddings are unavailable because GEMINI_API_KEY is not configured.',
      );
    }

    const trimmed = text.trim();
    if (!trimmed) {
      throw new InternalServerErrorException(
        'Cannot generate an embedding for empty text.',
      );
    }

    const taskType =
      purpose === 'document' ? 'RETRIEVAL_DOCUMENT' : 'RETRIEVAL_QUERY';

    try {
      const response = await this.client.models.embedContent({
        model: this.model,
        contents: trimmed,
        config: {
          taskType,
          outputDimensionality: this.dimensions,
          ...(purpose === 'document' && options?.title?.trim()
            ? { title: options.title.trim() }
            : {}),
        },
      });

      const values = response.embeddings?.[0]?.values;
      if (!Array.isArray(values) || values.length === 0) {
        throw new Error('Gemini returned an empty embedding vector.');
      }

      if (values.length !== this.dimensions) {
        throw new Error(
          `Expected ${this.dimensions}-dim embedding from ${this.model}, received ${values.length}.`,
        );
      }

      return values;
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown error';
      this.logger.error(
        `Gemini embedContent failed (model=${this.model}, purpose=${purpose}): ${detail}`,
      );
      throw new ServiceUnavailableException(
        'Failed to generate text embedding. Please try again shortly.',
      );
    }
  }
}
