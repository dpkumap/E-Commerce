import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import mongoose from 'mongoose';
import { buildProductEmbeddingText } from '../embeddings/product-embedding-text';
import { Product, ProductSchema } from '../products/schemas/product.schema';

const PACING_DELAY_MS = 300;
const MAX_RETRIES = 3;

interface CliFlags {
  dryRun: boolean;
  force: boolean;
  enrichMetadata: boolean;
}

interface EnrichedMetadata {
  description?: string;
  tags?: string[];
}

function parseFlags(argv: string[]): CliFlags {
  return {
    dryRun: argv.includes('--dry-run'),
    force: argv.includes('--force'),
    enrichMetadata: argv.includes('--enrich-metadata'),
  };
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(error: unknown): boolean {
  const status =
    typeof error === 'object' && error !== null && 'status' in error
      ? Number((error as { status?: unknown }).status)
      : undefined;
  if (status === 429 || (status !== undefined && status >= 500)) {
    return true;
  }
  const message =
    error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    message.includes('429') ||
    message.includes('rate limit') ||
    message.includes('quota') ||
    message.includes('unavailable') ||
    message.includes('timeout')
  );
}

async function withRetry<T>(label: string, fn: () => Promise<T>): Promise<T> {
  let attempt = 0;
  while (true) {
    try {
      return await fn();
    } catch (error) {
      attempt += 1;
      if (attempt >= MAX_RETRIES || !isRetryableError(error)) {
        throw error;
      }
      const delayMs = 800 * 2 ** (attempt - 1);
      console.warn(
        `  [retry ${attempt}/${MAX_RETRIES - 1}] ${label} failed, waiting ${delayMs}ms...`,
      );
      await sleep(delayMs);
    }
  }
}

async function generateMetadataDraft(
  ai: GoogleGenAI,
  textModel: string,
  product: { name: string; category: string; new_price: number },
): Promise<EnrichedMetadata> {
  const prompt = [
    'You are preparing concise, factual e-commerce catalog metadata.',
    `Product Name: "${product.name}"`,
    `Category: "${product.category}" (men, women, or kid)`,
    `Price: INR ${product.new_price}`,
    '',
    'Rules:',
    '- Return strictly valid JSON with keys "description" (string, 1-2 short sentences) and "tags" (array of 3-6 lowercase search keywords).',
    '- Do NOT invent fabric composition, GSM, thread count, fit type, care instructions, or features not directly supported by the product name and category.',
    '- Keep phrasing neutral, grounded, and accurate to what the title states.',
  ].join('\n');

  const response = await withRetry(`enrich:${product.name}`, () =>
    ai.models.generateContent({
      model: textModel,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        temperature: 0.2,
      },
    }),
  );

  const rawText = response.text?.trim();
  if (!rawText) {
    return {};
  }

  const parsed = JSON.parse(rawText) as {
    description?: unknown;
    tags?: unknown;
  };

  const result: EnrichedMetadata = {};
  if (typeof parsed.description === 'string' && parsed.description.trim()) {
    result.description = parsed.description.trim();
  }
  if (Array.isArray(parsed.tags)) {
    const cleanTags = parsed.tags
      .filter((t): t is string => typeof t === 'string')
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 6);
    if (cleanTags.length > 0) {
      result.tags = cleanTags;
    }
  }

  return result;
}

async function main(): Promise<void> {
  const flags = parseFlags(process.argv.slice(2));
  const mongoUrl = process.env.MONGODB_URL?.trim();
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const embeddingModel =
    process.env.GEMINI_EMBEDDING_MODEL?.trim() || 'gemini-embedding-001';
  const textModel = process.env.GEMINI_TEXT_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const dimensions = Number(process.env.GEMINI_EMBEDDING_DIMENSIONS || '768');

  if (!mongoUrl) {
    console.error('MONGODB_URL is missing. Configure backend-nest/.env first.');
    process.exitCode = 1;
    return;
  }

  if (!apiKey) {
    console.error(
      'GEMINI_API_KEY is missing. Set GEMINI_API_KEY in backend-nest/.env before running backfill:embeddings.',
    );
    process.exitCode = 1;
    return;
  }

  if (!Number.isInteger(dimensions) || ![768, 1536, 3072].includes(dimensions)) {
    console.error(
      `Invalid GEMINI_EMBEDDING_DIMENSIONS="${process.env.GEMINI_EMBEDDING_DIMENSIONS}". Use 768, 1536, or 3072.`,
    );
    process.exitCode = 1;
    return;
  }

  console.log(
    `Backfill config: model=${embeddingModel}, dimensions=${dimensions}, flags=${JSON.stringify(flags)}${flags.enrichMetadata ? `, textModel=${textModel}` : ''}`,
  );

  const ai = new GoogleGenAI({ apiKey });
  await mongoose.connect(mongoUrl);

  try {
    const ProductModel =
      mongoose.models[Product.name] ??
      mongoose.model(Product.name, ProductSchema);

    // Explicitly select `+embedding` because it defaults to `select: false` in ProductSchema.
    const products = await ProductModel.find({})
      .select('+embedding')
      .sort({ id: 1 })
      .lean();

    const availableTrueCount = products.filter((p) => p.available === true).length;
    const availableOtherCount = products.length - availableTrueCount;

    console.log(
      `Found ${products.length} product(s) | available=true: ${availableTrueCount} | available missing/false: ${availableOtherCount}`,
    );
    if (availableOtherCount > 0) {
      console.log(
        '  Note: $vectorSearch pre-filters on { available: true }, so products with missing/false `available` will be excluded from search results.',
      );
    }

    let skipped = 0;
    let updated = 0;
    let enriched = 0;
    let failed = 0;

    for (const product of products) {
      const hasValidEmbedding =
        Array.isArray(product.embedding) &&
        product.embedding.length === dimensions;
      const missingDescription = !product.description?.trim();
      const missingTags = !Array.isArray(product.tags) || product.tags.length === 0;
      const needsEnrichment =
        flags.enrichMetadata && (missingDescription || missingTags);

      if (hasValidEmbedding && !flags.force && !needsEnrichment) {
        skipped += 1;
        continue;
      }

      try {
        let nextDescription = product.description;
        let nextTags = product.tags ?? [];
        const metadataUpdates: Record<string, unknown> = {};

        if (needsEnrichment) {
          const draft = await generateMetadataDraft(ai, textModel, {
            name: product.name,
            category: product.category,
            new_price: product.new_price,
          });
          if (missingDescription && draft.description) {
            nextDescription = draft.description;
            metadataUpdates.description = draft.description;
          }
          if (missingTags && draft.tags?.length) {
            nextTags = draft.tags;
            metadataUpdates.tags = draft.tags;
          }
          await sleep(PACING_DELAY_MS);
        }

        const embeddingText = buildProductEmbeddingText({
          name: product.name,
          category: product.category,
          new_price: product.new_price,
          description: nextDescription,
          tags: nextTags,
        });

        if (flags.dryRun) {
          console.log(`\n[DRY RUN] Product id=${product.id} (${product.name})`);
          if (Object.keys(metadataUpdates).length > 0) {
            console.log(`  Proposed metadata: ${JSON.stringify(metadataUpdates)}`);
          }
          console.log(`  Embedding text:\n    ${embeddingText.replace(/\n/g, '\n    ')}`);
          updated += 1;
          if (Object.keys(metadataUpdates).length > 0) {
            enriched += 1;
          }
          continue;
        }

        const shouldEmbed =
          !hasValidEmbedding || flags.force || Object.keys(metadataUpdates).length > 0;
        const setPayload: Record<string, unknown> = { ...metadataUpdates };

        if (shouldEmbed) {
          const response = await withRetry(`embed:${product.id}`, () =>
            ai.models.embedContent({
              model: embeddingModel,
              contents: embeddingText,
              config: {
                taskType: 'RETRIEVAL_DOCUMENT',
                title: product.name,
                outputDimensionality: dimensions,
              },
            }),
          );

          const vector = response.embeddings?.[0]?.values;
          if (!Array.isArray(vector) || vector.length !== dimensions) {
            throw new Error(
              `Expected ${dimensions}-dim vector, received ${Array.isArray(vector) ? vector.length : 'empty'}.`,
            );
          }

          setPayload.embedding = vector;
        }

        await ProductModel.updateOne(
          { _id: product._id },
          { $set: setPayload },
        );

        updated += 1;
        if (Object.keys(metadataUpdates).length > 0) {
          enriched += 1;
        }
        console.log(
          `[OK] id=${product.id} "${product.name}"${Object.keys(metadataUpdates).length > 0 ? ' (enriched + embedded)' : ' (embedded)'}`,
        );

        await sleep(PACING_DELAY_MS);
      } catch (error) {
        failed += 1;
        const detail = error instanceof Error ? error.message : String(error);
        console.error(`[FAIL] id=${product.id} "${product.name}": ${detail}`);
      }
    }

    console.log(
      `\nSummary${flags.dryRun ? ' (DRY RUN)' : ''}: updated=${updated}, enriched=${enriched}, skipped=${skipped}, failed=${failed}`,
    );

    if (failed > 0) {
      process.exitCode = 1;
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(
    'backfill:embeddings failed:',
    error instanceof Error ? error.message : error,
  );
  process.exit(1);
});
