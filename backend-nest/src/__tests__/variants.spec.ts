import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BadRequestException } from '@nestjs/common';
import { buildCartKey, parseCartKey } from '../cart/cart-key.util';
import {
  isValidSize,
  normalizeAndValidateVariants,
  normalizeSize,
} from '../products/product-variants.util';
import {
  releaseOneItemStock,
  reserveOneItemStock,
} from '../orders/variant-stock.helper';

describe('cart-key.util', () => {
  it('round-trips legacy bare keys and sized composite keys including half-sizes', () => {
    assert.equal(buildCartKey(38), '38');
    assert.deepEqual(parseCartKey('38'), { productId: 38 });

    assert.equal(buildCartKey(38, 'm'), '38::M');
    assert.deepEqual(parseCartKey('38::M'), { productId: 38, size: 'M' });

    const footwearKey = buildCartKey(38, 'uk 8.5');
    assert.equal(footwearKey, '38::UK 8~5');
    assert.equal(footwearKey.includes('.'), false);
    assert.deepEqual(parseCartKey(footwearKey), {
      productId: 38,
      size: 'UK 8.5',
    });

    assert.equal(buildCartKey(12, '4-5y'), '12::4-5Y');
    assert.deepEqual(parseCartKey('12::4-5Y'), {
      productId: 12,
      size: '4-5Y',
    });
  });

  it('rejects forbidden characters, invalid sizes, and prototype pollution keys', () => {
    assert.equal(isValidSize('M$'), false);
    assert.equal(isValidSize('A::B'), false);
    assert.equal(isValidSize('UK 8~5'), false);
    assert.equal(isValidSize('-M'), false);
    assert.equal(isValidSize('M-'), false);
    assert.equal(normalizeSize('  uk   8.5 '), 'UK 8.5');

    assert.throws(() => buildCartKey(38, 'M$'));
    assert.throws(() => buildCartKey(38, 'A::B'));
    assert.throws(() => buildCartKey(38, 'UK 8~5'));

    assert.equal(parseCartKey('__proto__'), null);
    assert.equal(parseCartKey('constructor'), null);
    assert.equal(parseCartKey('prototype'), null);
    assert.equal(parseCartKey('38::__proto__'), null);
    assert.equal(parseCartKey('38::M::L'), null);
    assert.equal(parseCartKey('38::UK 8.5'), null); // raw dot must be encoded
  });
});

describe('product-variants.util', () => {
  it('rolls up stock server-side and normalizes sizes', () => {
    const result = normalizeAndValidateVariants([
      { size: 's', stock: 3, sku: ' CM-38-S ' },
      { size: ' m ', stock: 1 },
      { size: 'L', stock: 5 },
      { size: 'xl', stock: 0 },
    ]);

    assert.equal(result.totalStock, 9);
    assert.deepEqual(result.variants, [
      { size: 'S', stock: 3, sku: 'CM-38-S' },
      { size: 'M', stock: 1 },
      { size: 'L', stock: 5 },
      { size: 'XL', stock: 0 },
    ]);
  });

  it('rejects duplicate normalized sizes and over-limit arrays', () => {
    assert.throws(
      () =>
        normalizeAndValidateVariants([
          { size: 'm', stock: 2 },
          { size: ' M ', stock: 4 },
        ]),
      BadRequestException,
    );

    const twentyOne = Array.from({ length: 21 }, (_, idx) => ({
      size: `S${idx + 1}`,
      stock: 1,
    }));
    assert.throws(
      () => normalizeAndValidateVariants(twentyOne),
      BadRequestException,
    );
  });
});

describe('variant-stock.helper', () => {
  it('atomically reserves and rolls back a single variant without affecting sibling sizes', async () => {
    const state = {
      id: 38,
      available: true,
      stock: 9,
      variants: [
        { size: 'S', stock: 3 },
        { size: 'M', stock: 1 },
        { size: 'L', stock: 5 },
      ],
    };

    const mockModel = {
      findOneAndUpdate: (
        filter: {
          id: number;
          available?: boolean;
          variants?: { $elemMatch: { size: string; stock: { $gte: number } } };
        },
        update: { $inc: Record<string, number> },
      ) => ({
        lean: async () => {
          if (filter.id !== state.id || !state.available) return null;
          const match = filter.variants?.$elemMatch;
          if (!match) return null;
          const variant = state.variants.find((v) => v.size === match.size);
          if (!variant || variant.stock < match.stock.$gte) return null;
          variant.stock += update.$inc['variants.$.stock'] ?? 0;
          state.stock += update.$inc.stock ?? 0;
          return structuredClone(state);
        },
      }),
      updateOne: async (
        filter: {
          id: number;
          'variants.size'?: string;
          'variants.0'?: { $exists: boolean };
        },
        update: { $inc: Record<string, number> },
      ) => {
        if (filter.id !== state.id) return { matchedCount: 0 };
        if (filter['variants.size']) {
          const variant = state.variants.find(
            (v) => v.size === filter['variants.size'],
          );
          if (!variant) return { matchedCount: 0 };
          variant.stock += update.$inc['variants.$.stock'] ?? 0;
          state.stock += update.$inc.stock ?? 0;
          return { matchedCount: 1 };
        }
        return { matchedCount: 0 };
      },
      findOne: () => ({ lean: async () => structuredClone(state) }),
    };

    const logger = { warn: () => undefined, error: () => undefined };

    // First reservation for last 1× M succeeds
    const first = await reserveOneItemStock(mockModel as never, {
      productId: 38,
      size: 'M',
      quantity: 1,
    });
    assert.ok(first);
    assert.equal(state.stock, 8);
    assert.equal(state.variants.find((v) => v.size === 'M')?.stock, 0);
    assert.equal(state.variants.find((v) => v.size === 'L')?.stock, 5);

    // Concurrent second reservation for 1× M fails cleanly
    const second = await reserveOneItemStock(mockModel as never, {
      productId: 38,
      size: 'M',
      quantity: 1,
    });
    assert.equal(second, null);
    assert.equal(state.stock, 8);
    assert.equal(state.variants.find((v) => v.size === 'L')?.stock, 5);

    // Rollback restores M and top-level stock without touching sibling L
    const restored = await releaseOneItemStock(
      mockModel as never,
      { productId: 38, size: 'M', quantity: 1 },
      logger,
    );
    assert.equal(restored, true);
    assert.equal(state.stock, 9);
    assert.equal(state.variants.find((v) => v.size === 'M')?.stock, 1);
    assert.equal(state.variants.find((v) => v.size === 'L')?.stock, 5);
  });
});
