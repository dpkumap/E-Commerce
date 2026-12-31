import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { applyGarmentHybridRanking } from '../products/garment-hybrid-ranker';

const OPTIONS = { minScore: 0.8, scoreDrop: 0.025 };

describe('garment-hybrid-ranker', () => {
  it('keeps Kurta and drops Overshirt for "kurta" even within 0.025 vector score drop', () => {
    const candidates = [
      {
        id: 44,
        name: 'Kids Ivory Cotton Festive Kurta Pajama',
        tags: ['kids kurta', 'festive wear', 'ethnic'],
        score: 0.8278,
      },
      {
        id: 41,
        name: 'Kids Sage-Olive Linen Overshirt Set',
        tags: ['kids overshirt', 'linen', 'casual'],
        score: 0.8066,
      },
      {
        id: 51,
        name: 'Kids Warm Sand Relaxed Chino Joggers',
        tags: ['kids pants', 'chinos', 'joggers'],
        score: 0.7882,
      },
    ];

    const results = applyGarmentHybridRanking('kurta', candidates, OPTIONS);
    assert.deepEqual(
      results.map((r) => r.id),
      [44],
    );
  });

  it('matches synonyms like "pants" to chinos/joggers/trousers', () => {
    const candidates = [
      {
        id: 41,
        name: 'Kids Sage-Olive Linen Overshirt Set',
        tags: ['kids overshirt', 'linen'],
        score: 0.815,
      },
      {
        id: 51,
        name: 'Kids Warm Sand Relaxed Chino Joggers',
        tags: ['kids pants', 'chinos', 'joggers'],
        score: 0.811,
      },
    ];

    const results = applyGarmentHybridRanking('pants', candidates, OPTIONS);
    assert.deepEqual(
      results.map((r) => r.id),
      [51],
    );
  });

  it('prefers exact multi-term garment matches (e.g. "bomber jacket" over bandhgala jacket)', () => {
    const candidates = [
      {
        id: 39,
        name: 'Charcoal Wool-Blend Bandhgala Jacket',
        tags: ['bandhgala', 'mens jacket', 'formal'],
        score: 0.84,
      },
      {
        id: 47,
        name: 'Sand Suede-Finish Minimal Bomber Jacket',
        tags: ['bomber jacket', 'outerwear', 'mens jacket'],
        score: 0.83,
      },
    ];

    const results = applyGarmentHybridRanking(
      'bomber jacket',
      candidates,
      OPTIONS,
    );
    assert.deepEqual(
      results.map((r) => r.id),
      [47],
    );
  });

  it('stays pure semantic for vibe/occasion queries with no garment noun', () => {
    const candidates = [
      {
        id: 43,
        name: 'Ivory Embroidered Cotton Kurta Set',
        tags: ['festive', 'ethnic wear'],
        score: 0.84,
      },
      {
        id: 40,
        name: 'Terracotta Colorblock Pleated Midi Dress',
        tags: ['resort wear', 'midi dress'],
        score: 0.822,
      },
      {
        id: 50,
        name: 'Espresso High-Waist Wide-Leg Trousers',
        tags: ['workwear'],
        score: 0.79,
      },
    ];

    const results = applyGarmentHybridRanking(
      'ivory festive outfit',
      candidates,
      OPTIONS,
    );
    assert.deepEqual(
      results.map((r) => r.id),
      [43, 40],
    );
  });

  it('returns empty array when an explicit garment type is absent from the catalog', () => {
    const candidates = [
      {
        id: 47,
        name: 'Sand Suede-Finish Minimal Bomber Jacket',
        tags: ['bomber jacket', 'outerwear'],
        score: 0.82,
      },
    ];

    const results = applyGarmentHybridRanking('hoodie', candidates, OPTIONS);
    assert.deepEqual(results, []);
  });

  it('handles plurals like "kurtas" and ignores description-only mentions', () => {
    const candidates = [
      {
        id: 41,
        name: 'Kids Sage-Olive Linen Overshirt Set',
        tags: ['kids overshirt', 'linen'],
        score: 0.82,
      },
      {
        id: 44,
        name: 'Kids Ivory Cotton Festive Kurta Pajama',
        tags: ['kids kurta', 'festive'],
        score: 0.815,
      },
    ];

    const results = applyGarmentHybridRanking('kurtas', candidates, OPTIONS);
    assert.deepEqual(
      results.map((r) => r.id),
      [44],
    );
  });
});
