import 'dotenv/config';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { GoogleGenAI } from '@google/genai';
import { v2 as cloudinary } from 'cloudinary';
import Redis from 'ioredis';
import mongoose from 'mongoose';
import { buildProductEmbeddingText } from '../embeddings/product-embedding-text';
import { Counter, CounterSchema } from '../products/schemas/counter.schema';
import {
  Product,
  ProductCategory,
  ProductSchema,
  ProductVariant,
  SizeType,
} from '../products/schemas/product.schema';

const PRODUCT_COUNTER_ID = 'productId';
const CATALOG_VERSION_KEY = 'chat:catalog_version';

interface CapsuleItemSpec {
  slug: string;
  name: string;
  category: ProductCategory;
  new_price: number;
  old_price: number;
  sizeType: SizeType;
  variants: ProductVariant[];
  description: string;
  tags: string[];
}

export const CAPSULE_ITEMS: CapsuleItemSpec[] = [
  // Men (5)
  {
    slug: 'men-charcoal-bandhgala',
    name: 'Charcoal Wool-Blend Bandhgala Jacket',
    category: 'men',
    new_price: 5999,
    old_price: 7499,
    sizeType: 'alpha',
    variants: [
      { size: 'S', stock: 6, sku: 'CM-M-BHG-S' },
      { size: 'M', stock: 10, sku: 'CM-M-BHG-M' },
      { size: 'L', stock: 8, sku: 'CM-M-BHG-L' },
      { size: 'XL', stock: 5, sku: 'CM-M-BHG-XL' },
    ],
    description:
      'Structured mandarin-collar bandhgala jacket tailored in a charcoal wool-blend weave with brushed metal buttons and clean architectural shoulders for formal and festive evenings.',
    tags: [
      'bandhgala',
      'tailored',
      'formal',
      'festive',
      'mens jacket',
      'evening wear',
      'charcoal',
    ],
  },
  {
    slug: 'men-ivory-linen-shirt',
    name: 'Ivory Relaxed Linen Mandarin Shirt',
    category: 'men',
    new_price: 2299,
    old_price: 2899,
    sizeType: 'alpha',
    variants: [
      { size: 'S', stock: 8, sku: 'CM-M-ILN-S' },
      { size: 'M', stock: 12, sku: 'CM-M-ILN-M' },
      { size: 'L', stock: 10, sku: 'CM-M-ILN-L' },
      { size: 'XL', stock: 6, sku: 'CM-M-ILN-XL' },
      { size: 'XXL', stock: 4, sku: 'CM-M-ILN-XXL' },
    ],
    description:
      'Breathable ivory linen casual shirt cut in a relaxed silhouette with a clean mandarin collar and understated matte buttons. Ideal for warm-weather smart-casual dressing.',
    tags: [
      'linen shirt',
      'casual shirt',
      'mandarin collar',
      'summer',
      'breathable',
      'ivory',
      'white shirt',
    ],
  },
  {
    slug: 'men-olive-overshirt',
    name: 'Olive Textured Cotton Overshirt',
    category: 'men',
    new_price: 2799,
    old_price: 3499,
    sizeType: 'alpha',
    variants: [
      { size: 'S', stock: 5, sku: 'CM-M-OOS-S' },
      { size: 'M', stock: 9, sku: 'CM-M-OOS-M' },
      { size: 'L', stock: 9, sku: 'CM-M-OOS-L' },
      { size: 'XL', stock: 6, sku: 'CM-M-OOS-XL' },
    ],
    description:
      'Mid-weight olive green cotton overshirt with subtle slub texture, chest patch pockets, and tonal buttons. Designed to layer effortlessly over tees or fine knits.',
    tags: [
      'overshirt',
      'jacket',
      'olive green',
      'casual layering',
      'smart casual',
      'cotton',
    ],
  },
  {
    slug: 'men-sand-bomber-jacket',
    name: 'Sand Suede-Finish Minimal Bomber Jacket',
    category: 'men',
    new_price: 3999,
    old_price: 4999,
    sizeType: 'alpha',
    variants: [
      { size: 'S', stock: 4, sku: 'CM-M-SBM-S' },
      { size: 'M', stock: 8, sku: 'CM-M-SBM-M' },
      { size: 'L', stock: 7, sku: 'CM-M-SBM-L' },
      { size: 'XL', stock: 5, sku: 'CM-M-SBM-XL' },
    ],
    description:
      'Clean-lined bomber jacket crafted in a soft sand-beige suede-finish fabric with a matte brushed-brass zip and tonal ribbed trims for modern everyday outerwear.',
    tags: [
      'bomber jacket',
      'outerwear',
      'beige',
      'sand',
      'zip jacket',
      'slim fit',
      'mens jacket',
    ],
  },
  {
    slug: 'men-navy-pleated-trousers',
    name: 'Midnight Navy Tailored Pleated Trousers',
    category: 'men',
    new_price: 2499,
    old_price: 3199,
    sizeType: 'numeric',
    variants: [
      { size: '30', stock: 6, sku: 'CM-M-NPT-30' },
      { size: '32', stock: 10, sku: 'CM-M-NPT-32' },
      { size: '34', stock: 8, sku: 'CM-M-NPT-34' },
      { size: '36', stock: 6, sku: 'CM-M-NPT-36' },
    ],
    description:
      'Single-pleat tailored trousers in midnight navy with a crisp front crease, subtle taper through the leg, and refined drape suited for office and evening wear.',
    tags: [
      'trousers',
      'pants',
      'pleated',
      'formal',
      'navy blue',
      'office wear',
      'tailored',
    ],
  },

  // Women (5)
  {
    slug: 'women-terracotta-pleated-dress',
    name: 'Terracotta Colorblock Pleated Midi Dress',
    category: 'women',
    new_price: 3499,
    old_price: 4299,
    sizeType: 'alpha',
    variants: [
      { size: 'XS', stock: 5, sku: 'CM-W-TPD-XS' },
      { size: 'S', stock: 9, sku: 'CM-W-TPD-S' },
      { size: 'M', stock: 10, sku: 'CM-W-TPD-M' },
      { size: 'L', stock: 6, sku: 'CM-W-TPD-L' },
      { size: 'XL', stock: 4, sku: 'CM-W-TPD-XL' },
    ],
    description:
      'Sleeveless pleated midi dress pairing warm terracotta and ivory colorblock panels with a soft tie-waist belt for effortless movement from brunch to resort evenings.',
    tags: [
      'midi dress',
      'pleated dress',
      'terracotta',
      'rust',
      'sleeveless',
      'resort wear',
      'womens dress',
    ],
  },
  {
    slug: 'women-ivory-cotton-kurta-set',
    name: 'Ivory Embroidered Cotton Kurta Set',
    category: 'women',
    new_price: 3899,
    old_price: 4899,
    sizeType: 'alpha',
    variants: [
      { size: 'XS', stock: 4, sku: 'CM-W-IKS-XS' },
      { size: 'S', stock: 8, sku: 'CM-W-IKS-S' },
      { size: 'M', stock: 9, sku: 'CM-W-IKS-M' },
      { size: 'L', stock: 6, sku: 'CM-W-IKS-L' },
      { size: 'XL', stock: 3, sku: 'CM-W-IKS-XL' },
    ],
    description:
      'Straight-cut ivory cotton kurta detailed with delicate tonal embroidery along the neckline and cuffs, paired with matching relaxed ankle trousers for understated festive grace.',
    tags: [
      'kurta set',
      'ethnic wear',
      'ivory',
      'festive',
      'embroidered',
      'cotton',
      'indian wear',
    ],
  },
  {
    slug: 'women-camel-linen-blazer',
    name: 'Warm Camel Single-Breasted Linen Blazer',
    category: 'women',
    new_price: 4499,
    old_price: 5699,
    sizeType: 'alpha',
    variants: [
      { size: 'XS', stock: 4, sku: 'CM-W-CLB-XS' },
      { size: 'S', stock: 7, sku: 'CM-W-CLB-S' },
      { size: 'M', stock: 8, sku: 'CM-W-CLB-M' },
      { size: 'L', stock: 5, sku: 'CM-W-CLB-L' },
    ],
    description:
      'Single-breasted linen blazer in warm camel with notched lapels, horn-tone buttons, and a relaxed tailored drape built to polish both office wear and weekend denim.',
    tags: [
      'blazer',
      'jacket',
      'camel',
      'beige',
      'office wear',
      'linen',
      'tailored',
    ],
  },
  {
    slug: 'women-sage-wrap-shirt-dress',
    name: 'Sage Green Belted Linen Shirt Dress',
    category: 'women',
    new_price: 2999,
    old_price: 3799,
    sizeType: 'alpha',
    variants: [
      { size: 'XS', stock: 6, sku: 'CM-W-SSD-XS' },
      { size: 'S', stock: 10, sku: 'CM-W-SSD-S' },
      { size: 'M', stock: 9, sku: 'CM-W-SSD-M' },
      { size: 'L', stock: 6, sku: 'CM-W-SSD-L' },
      { size: 'XL', stock: 4, sku: 'CM-W-SSD-XL' },
    ],
    description:
      'Button-front midi shirt dress in muted sage green linen featuring softly rolled sleeves and a removable waist sash for breathable, easy everyday elegance.',
    tags: [
      'shirt dress',
      'sage green',
      'belted',
      'casual dress',
      'linen',
      'breathable',
      'summer dress',
    ],
  },
  {
    slug: 'women-espresso-wide-trousers',
    name: 'Espresso High-Waist Wide-Leg Trousers',
    category: 'women',
    new_price: 2599,
    old_price: 3299,
    sizeType: 'numeric',
    variants: [
      { size: '26', stock: 5, sku: 'CM-W-EWT-26' },
      { size: '28', stock: 8, sku: 'CM-W-EWT-28' },
      { size: '30', stock: 9, sku: 'CM-W-EWT-30' },
      { size: '32', stock: 6, sku: 'CM-W-EWT-32' },
      { size: '34', stock: 4, sku: 'CM-W-EWT-34' },
    ],
    description:
      'High-waisted wide-leg trousers in rich espresso brown with elongated front pleats and a fluid silhouette that transitions seamlessly from desk to dinner.',
    tags: [
      'trousers',
      'wide leg',
      'espresso brown',
      'high waist',
      'workwear',
      'tailored',
      'pants',
    ],
  },

  // Kids (5)
  {
    slug: 'kid-olive-linen-overshirt',
    name: 'Kids Sage-Olive Linen Overshirt Set',
    category: 'kid',
    new_price: 1699,
    old_price: 2199,
    sizeType: 'kids',
    variants: [
      { size: '4-5Y', stock: 8, sku: 'CM-K-OLO-45' },
      { size: '6-7Y', stock: 10, sku: 'CM-K-OLO-67' },
      { size: '8-9Y', stock: 8, sku: 'CM-K-OLO-89' },
      { size: '10-12Y', stock: 6, sku: 'CM-K-OLO-1012' },
    ],
    description:
      'Soft breathable sage-olive linen overshirt layered over an ivory cotton tee, built for comfortable all-day play and effortless weekend family outings.',
    tags: [
      'kids overshirt',
      'linen',
      'sage green',
      'casual',
      'boys outfit',
      'layering',
      'kids shirt',
    ],
  },
  {
    slug: 'kid-ivory-festive-kurta',
    name: 'Kids Ivory Cotton Festive Kurta Pajama',
    category: 'kid',
    new_price: 1899,
    old_price: 2399,
    sizeType: 'kids',
    variants: [
      { size: '2-3Y', stock: 6, sku: 'CM-K-IFK-23' },
      { size: '4-5Y', stock: 9, sku: 'CM-K-IFK-45' },
      { size: '6-7Y', stock: 8, sku: 'CM-K-IFK-67' },
      { size: '8-9Y', stock: 6, sku: 'CM-K-IFK-89' },
      { size: '10-12Y', stock: 5, sku: 'CM-K-IFK-1012' },
    ],
    description:
      'Classic ivory cotton kurta with subtle textured placket buttons paired with soft elastic-waist pajama trousers, tailored for comfortable festive celebrations.',
    tags: [
      'kids kurta',
      'festive wear',
      'ethnic',
      'ivory',
      'cotton',
      'traditional',
      'kurta pajama',
    ],
  },
  {
    slug: 'kid-terracotta-linen-dress',
    name: 'Kids Terracotta Smocked Cotton Dress',
    category: 'kid',
    new_price: 1499,
    old_price: 1899,
    sizeType: 'kids',
    variants: [
      { size: '2-3Y', stock: 7, sku: 'CM-K-TLD-23' },
      { size: '4-5Y', stock: 9, sku: 'CM-K-TLD-45' },
      { size: '6-7Y', stock: 8, sku: 'CM-K-TLD-67' },
      { size: '8-9Y', stock: 6, sku: 'CM-K-TLD-89' },
    ],
    description:
      'Lightweight terracotta cotton dress featuring a gently smocked bodice and softly flared skirt for breathable summer comfort and cheerful movement.',
    tags: [
      'kids dress',
      'girls dress',
      'terracotta',
      'cotton',
      'summer',
      'smocked',
      'casual',
    ],
  },
  {
    slug: 'kid-navy-quilted-bomber',
    name: 'Kids Midnight Navy Quilted Bomber Jacket',
    category: 'kid',
    new_price: 2199,
    old_price: 2799,
    sizeType: 'kids',
    variants: [
      { size: '4-5Y', stock: 6, sku: 'CM-K-NQB-45' },
      { size: '6-7Y', stock: 8, sku: 'CM-K-NQB-67' },
      { size: '8-9Y', stock: 8, sku: 'CM-K-NQB-89' },
      { size: '10-12Y', stock: 6, sku: 'CM-K-NQB-1012' },
    ],
    description:
      'Cozy lightweight quilted bomber jacket in midnight navy with soft rib-knit trims and a smooth front zip — built for crisp mornings and layered travel wear.',
    tags: [
      'kids jacket',
      'bomber jacket',
      'navy blue',
      'outerwear',
      'winter',
      'quilted',
      'warm layer',
    ],
  },
  {
    slug: 'kid-sand-relaxed-chinos',
    name: 'Kids Warm Sand Relaxed Chino Joggers',
    category: 'kid',
    new_price: 1299,
    old_price: 1699,
    sizeType: 'kids',
    variants: [
      { size: '2-3Y', stock: 8, sku: 'CM-K-SRC-23' },
      { size: '4-5Y', stock: 10, sku: 'CM-K-SRC-45' },
      { size: '6-7Y', stock: 9, sku: 'CM-K-SRC-67' },
      { size: '8-9Y', stock: 7, sku: 'CM-K-SRC-89' },
      { size: '10-12Y', stock: 6, sku: 'CM-K-SRC-1012' },
    ],
    description:
      'Everyday stretch-cotton chino joggers in warm sand beige with a soft drawstring waistband and tapered ankle cuffs designed for durable, fuss-free comfort.',
    tags: [
      'kids pants',
      'chinos',
      'joggers',
      'beige',
      'everyday',
      'cotton',
      'trousers',
    ],
  },
];

function getArgValue(argv: string[], flag: string): string | undefined {
  const idx = argv.indexOf(flag);
  if (idx !== -1 && idx + 1 < argv.length) {
    return argv[idx + 1];
  }
  const prefixed = argv.find((a) => a.startsWith(`${flag}=`));
  return prefixed ? prefixed.slice(flag.length + 1) : undefined;
}

async function bumpRedisCatalogVersion(redisUrl: string): Promise<void> {
  const useTls = redisUrl.startsWith('rediss://');
  const client = new Redis(redisUrl, {
    lazyConnect: true,
    connectTimeout: 2000,
    commandTimeout: 1000,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
    ...(useTls ? { tls: {} } : {}),
  });

  client.on('error', (error: Error) => {
    console.warn(`Redis warning: ${error.message}`);
  });

  try {
    await client.connect();
    const nextVersion = await client.incr(CATALOG_VERSION_KEY);
    console.log(
      `Incremented Redis "${CATALOG_VERSION_KEY}" -> ${nextVersion} (stale chat cache cleared).`,
    );
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error);
    console.warn(
      `Warning: could not bump "${CATALOG_VERSION_KEY}" in Redis (continuing): ${detail}`,
    );
  } finally {
    try {
      await client.quit();
    } catch {
      client.disconnect();
    }
  }
}

async function main(): Promise<void> {
  const argv = process.argv.slice(2);
  const dryRun = argv.includes('--dry-run');
  const archiveLegacy = argv.includes('--archive-legacy');
  const manifestPath = getArgValue(argv, '--manifest');

  const mongoUrl = process.env.MONGODB_URL?.trim();
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_SECRET_KEY?.trim();
  const geminiApiKey = process.env.GEMINI_API_KEY?.trim();
  const embeddingModel =
    process.env.GEMINI_EMBEDDING_MODEL?.trim() || 'gemini-embedding-001';
  const embeddingDimensions =
    Number(process.env.GEMINI_EMBEDDING_DIMENSIONS) || 768;
  const redisUrl = process.env.REDIS_URL?.trim();

  if (!mongoUrl) {
    console.error('MONGODB_URL is missing in backend-nest/.env.');
    process.exitCode = 1;
    return;
  }

  let imageMap: Record<string, string> = {};
  if (manifestPath) {
    const resolved = path.resolve(manifestPath);
    if (!fs.existsSync(resolved)) {
      console.error(`Manifest file not found: ${resolved}`);
      process.exitCode = 1;
      return;
    }
    imageMap = JSON.parse(fs.readFileSync(resolved, 'utf8')) as Record<
      string,
      string
    >;
  }

  if (!dryRun && (!cloudName || !apiKey || !apiSecret)) {
    console.error(
      'Cloudinary credentials (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_SECRET_KEY) are required unless using --dry-run.',
    );
    process.exitCode = 1;
    return;
  }

  if (!dryRun) {
    cloudinary.config({
      cloud_name: cloudName,
      api_key: apiKey,
      api_secret: apiSecret,
    });
  }

  const ai = geminiApiKey ? new GoogleGenAI({ apiKey: geminiApiKey }) : null;

  await mongoose.connect(mongoUrl);
  const ProductModel = mongoose.model(Product.name, ProductSchema);
  const CounterModel = mongoose.model(Counter.name, CounterSchema);

  try {
    // Ensure product counter is >= highest existing ID
    const highest = await ProductModel.findOne({})
      .sort({ id: -1 })
      .select('id')
      .lean();
    const maxId = highest?.id ?? 0;
    if (!dryRun) {
      await CounterModel.findOneAndUpdate(
        { _id: PRODUCT_COUNTER_ID },
        { $max: { seq: maxId } },
        { upsert: true, new: true },
      );
    }

    const capsuleNames = new Set(CAPSULE_ITEMS.map((item) => item.name));
    let created = 0;
    let updated = 0;
    let skipped = 0;

    // Interleave slightly across categories when assigning timestamps so Home
    // "New Collections" (8 newest) shows a balanced mix of men, women, and kid.
    const orderedItems: CapsuleItemSpec[] = [];
    for (let i = 0; i < 5; i += 1) {
      const m = CAPSULE_ITEMS.filter((x) => x.category === 'men')[i];
      const w = CAPSULE_ITEMS.filter((x) => x.category === 'women')[i];
      const k = CAPSULE_ITEMS.filter((x) => x.category === 'kid')[i];
      if (m) orderedItems.push(m);
      if (w) orderedItems.push(w);
      if (k) orderedItems.push(k);
    }

    const baseTime = Date.now();

    for (let idx = 0; idx < orderedItems.length; idx += 1) {
      const item = orderedItems[idx];
      const totalStock = item.variants.reduce((sum, v) => sum + v.stock, 0);
      const localImagePath = imageMap[item.slug];
      const existing = await ProductModel.findOne({ name: item.name }).lean();

      if (dryRun) {
        const hasFile = localImagePath ? fs.existsSync(localImagePath) : false;
        console.log(
          `[DRY RUN] ${existing ? 'UPDATE' : 'CREATE'} | ${item.category.padEnd(5)} | ${item.name} | INR ${item.new_price} | stock=${totalStock} | image=${localImagePath ? (hasFile ? 'OK' : 'MISSING') : 'NONE'}`,
        );
        continue;
      }

      let imageUrl = existing?.image ?? '';
      if (localImagePath) {
        if (!fs.existsSync(localImagePath)) {
          throw new Error(
            `Image file missing for slug "${item.slug}": ${localImagePath}`,
          );
        }
        const uploadResult = await cloudinary.uploader.upload(localImagePath, {
          resource_type: 'image',
          public_id: `crownmode/capsule-${item.slug}`,
          overwrite: true,
        });
        imageUrl = uploadResult.secure_url;
        console.log(`  Uploaded ${item.slug} -> ${imageUrl}`);
      } else if (!imageUrl) {
        console.warn(
          `  Skipping "${item.name}": no image in manifest and product does not exist yet.`,
        );
        skipped += 1;
        continue;
      }

      let embedding: number[] | undefined;
      if (ai) {
        const text = buildProductEmbeddingText({
          name: item.name,
          category: item.category,
          new_price: item.new_price,
          description: item.description,
          tags: item.tags,
          variants: item.variants,
        });
        const embedRes = await ai.models.embedContent({
          model: embeddingModel,
          contents: text,
          config: {
            taskType: 'RETRIEVAL_DOCUMENT',
            title: item.name,
            outputDimensionality: embeddingDimensions,
          },
        });
        const values = embedRes.embeddings?.[0]?.values;
        if (Array.isArray(values) && values.length === embeddingDimensions) {
          embedding = values;
        }
      }

      const itemDate = new Date(baseTime - idx * 60_000);

      if (existing) {
        await ProductModel.updateOne(
          { _id: existing._id },
          {
            $set: {
              category: item.category,
              image: imageUrl,
              images: [imageUrl],
              new_price: item.new_price,
              old_price: item.old_price,
              available: true,
              stock: totalStock,
              sizeType: item.sizeType,
              variants: item.variants,
              description: item.description,
              tags: item.tags,
              date: itemDate,
              ...(embedding ? { embedding } : {}),
            },
          },
        );
        updated += 1;
        console.log(
          `  Updated #${existing.id} (${item.category}): ${item.name}`,
        );
      } else {
        const counter = await CounterModel.findOneAndUpdate(
          { _id: PRODUCT_COUNTER_ID },
          { $inc: { seq: 1 } },
          { upsert: true, new: true },
        );
        await ProductModel.create({
          id: counter.seq,
          name: item.name,
          category: item.category,
          image: imageUrl,
          images: [imageUrl],
          new_price: item.new_price,
          old_price: item.old_price,
          available: true,
          stock: totalStock,
          sizeType: item.sizeType,
          variants: item.variants,
          description: item.description,
          tags: item.tags,
          date: itemDate,
          ...(embedding ? { embedding } : {}),
        });
        created += 1;
        console.log(
          `  Created #${counter.seq} (${item.category}): ${item.name}`,
        );
      }
    }

    if (archiveLegacy) {
      const legacyFilter = {
        name: { $nin: Array.from(capsuleNames) },
        available: { $ne: false },
      };
      const legacyCount = await ProductModel.countDocuments(legacyFilter);
      if (dryRun) {
        console.log(
          `[DRY RUN] Would archive ${legacyCount} legacy product(s) (set available=false).`,
        );
      } else if (legacyCount > 0) {
        const res = await ProductModel.updateMany(legacyFilter, {
          $set: { available: false },
        });
        console.log(
          `Archived ${res.modifiedCount} legacy product(s) (available=false; preserved for past orders/receipts).`,
        );
      } else {
        console.log('No active legacy products to archive.');
      }
    }

    if (!dryRun) {
      console.log(
        `Done: created=${created}, updated=${updated}, skipped=${skipped}.`,
      );
      if (redisUrl && (created > 0 || updated > 0 || archiveLegacy)) {
        await bumpRedisCatalogVersion(redisUrl);
      }
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(
    'seed:capsule failed:',
    error instanceof Error ? error.message : error,
  );
  process.exit(1);
});
