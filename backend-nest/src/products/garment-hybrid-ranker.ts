export interface HybridRankCandidate {
  id?: number;
  name: string;
  tags?: string[];
  score?: number | null;
}

export interface HybridRankOptions {
  minScore: number;
  scoreDrop: number;
}

// Canonical garment synonym groups. Keeping kurta/overshirt/shirt/bomber/blazer/bandhgala
// distinct ensures specific queries never leak loosely related garments via vector overlap.
const GARMENT_GROUPS: Readonly<Record<string, ReadonlyArray<string>>> = {
  kurta: ['kurta', 'kurtas', 'kurti', 'kurtis'],
  overshirt: ['overshirt', 'overshirts', 'shacket', 'shackets'],
  shirt: ['shirt', 'shirts'],
  tshirt: ['tshirt', 'tshirts', 'tee', 'tees', 'polo', 'polos'],
  bandhgala: ['bandhgala', 'bandhgalas', 'sherwani', 'sherwanis', 'nehru'],
  bomber: ['bomber', 'bombers'],
  blazer: ['blazer', 'blazers'],
  jacket: ['jacket', 'jackets', 'coat', 'coats', 'outerwear'],
  dress: ['dress', 'dresses', 'gown', 'gowns', 'midi', 'maxi'],
  trouser: [
    'trouser',
    'trousers',
    'pant',
    'pants',
    'chino',
    'chinos',
    'jogger',
    'joggers',
    'jean',
    'jeans',
  ],
  hoodie: ['hoodie', 'hoodies', 'sweatshirt', 'sweatshirts'],
  sweater: ['sweater', 'sweaters', 'pullover', 'pullovers', 'cardigan', 'cardigans'],
  skirt: ['skirt', 'skirts'],
  shorts: ['short', 'shorts'],
  saree: ['saree', 'sarees', 'sari', 'saris'],
  lehenga: ['lehenga', 'lehengas'],
  shoe: [
    'shoe',
    'shoes',
    'sneaker',
    'sneakers',
    'loafer',
    'loafers',
    'boot',
    'boots',
    'sandal',
    'sandals',
    'flat',
    'flats',
  ],
};

const TOKEN_TO_GROUP = new Map<string, string>();
for (const [group, words] of Object.entries(GARMENT_GROUPS)) {
  for (const word of words) {
    TOKEN_TO_GROUP.set(word, group);
  }
}

function tokenizeWords(input: string): string[] {
  const normalized = input
    .toLowerCase()
    .replace(/\bt[\s-]+shirts?\b/g, 'tshirt')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  if (!normalized) return [];
  return normalized.split(/\s+/);
}

export function extractGarmentGroups(text: string): Set<string> {
  const found = new Set<string>();
  for (const token of tokenizeWords(text)) {
    const group = TOKEN_TO_GROUP.get(token);
    if (group) {
      found.add(group);
    }
  }
  return found;
}

function applyVectorScoreCutoff<T extends HybridRankCandidate>(
  items: T[],
  options: HybridRankOptions,
): T[] {
  if (items.length === 0) return [];
  const topScore = typeof items[0].score === 'number' ? items[0].score : 0;

  if (options.minScore > 0 && topScore < options.minScore) {
    return [];
  }

  const relativeFloor =
    options.scoreDrop > 0 ? topScore - options.scoreDrop : 0;
  const cutoff = Math.max(options.minScore, relativeFloor);
  if (cutoff <= 0) return items;

  return items.filter(
    (item) => typeof item.score === 'number' && item.score >= cutoff,
  );
}

function getCandidateGarmentGroups(item: HybridRankCandidate): Set<string> {
  // Match strictly against title + tags (not description, which often mentions styling companions).
  const text = [item.name, ...(item.tags ?? [])].join(' ');
  return extractGarmentGroups(text);
}

export function applyGarmentHybridRanking<T extends HybridRankCandidate>(
  cleanedQuery: string,
  candidates: T[],
  options: HybridRankOptions,
): T[] {
  if (candidates.length === 0) return [];

  const queryGroups = extractGarmentGroups(cleanedQuery);

  // Vibe / occasion queries (e.g. "summer wedding outfit") stay pure semantic.
  if (queryGroups.size === 0) {
    return applyVectorScoreCutoff(candidates, options);
  }

  const exactMatches: Array<{ item: T; score: number }> = [];
  const partialMatches: Array<{ item: T; overlap: number; score: number }> = [];

  for (const item of candidates) {
    const itemGroups = getCandidateGarmentGroups(item);
    let overlap = 0;
    for (const group of queryGroups) {
      if (itemGroups.has(group)) overlap += 1;
    }

    if (overlap === 0) continue;

    const score = typeof item.score === 'number' ? item.score : 0;
    if (overlap === queryGroups.size) {
      exactMatches.push({ item, score });
    } else {
      partialMatches.push({ item, overlap, score });
    }
  }

  // Prefer products matching ALL requested garment terms (e.g. "bomber jacket" -> bombers only).
  if (exactMatches.length > 0) {
    exactMatches.sort((a, b) => b.score - a.score);
    const ranked = exactMatches.map((entry) => entry.item);
    return options.minScore > 0
      ? ranked.filter(
          (item) =>
            typeof item.score === 'number' && item.score >= options.minScore,
        )
      : ranked;
  }

  if (partialMatches.length > 0) {
    partialMatches.sort((a, b) => b.overlap - a.overlap || b.score - a.score);
    const ranked = partialMatches.map((entry) => entry.item);
    return applyVectorScoreCutoff(ranked, options);
  }

  // Explicit garment type requested (e.g. "hoodie" or "saree") with zero catalog matches.
  return [];
}
