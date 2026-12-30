import 'dotenv/config';
import Redis from 'ioredis';
import mongoose from 'mongoose';

const DEFAULT_STOCK = 10;
const CATALOG_VERSION_KEY = 'chat:catalog_version';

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
  const dryRun = process.argv.slice(2).includes('--dry-run');
  const mongoUrl = process.env.MONGODB_URL?.trim();
  const redisUrl = process.env.REDIS_URL?.trim();

  if (!mongoUrl) {
    console.error('MONGODB_URL is missing. Configure backend-nest/.env first.');
    process.exitCode = 1;
    return;
  }

  await mongoose.connect(mongoUrl);

  try {
    const productsCollection = mongoose.connection.collection('products');
    const filter = { stock: { $exists: false } };

    const missingCount = await productsCollection.countDocuments(filter);

    if (dryRun) {
      const sample = await productsCollection
        .find(filter, { projection: { _id: 0, id: 1, name: 1, category: 1 } })
        .sort({ id: 1 })
        .limit(10)
        .toArray();

      console.log(
        `[DRY RUN] Found ${missingCount} product(s) missing the "stock" field. Would set stock=${DEFAULT_STOCK}.`,
      );
      if (sample.length > 0) {
        console.log('Sample product IDs:');
        for (const doc of sample) {
          console.log(`  id=${doc.id} (${doc.category}) - ${doc.name}`);
        }
      }
      return;
    }

    if (missingCount === 0) {
      console.log('All products already have a "stock" field. Nothing to update.');
      return;
    }

    const result = await productsCollection.updateMany(filter, {
      $set: { stock: DEFAULT_STOCK },
    });

    console.log(
      `Updated ${result.modifiedCount} product(s) with default stock=${DEFAULT_STOCK} (matched=${result.matchedCount}).`,
    );

    if (result.modifiedCount > 0 && redisUrl) {
      await bumpRedisCatalogVersion(redisUrl);
    } else if (result.modifiedCount > 0 && !redisUrl) {
      console.log(
        'REDIS_URL is not configured; skipped bumping chat:catalog_version.',
      );
    }
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((error) => {
  console.error(
    'backfill:stock failed:',
    error instanceof Error ? error.message : error,
  );
  process.exit(1);
});
