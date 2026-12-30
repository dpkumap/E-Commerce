import { ProductCategory } from './schemas/product.schema';

export interface ParsedSearchQuery {
  cleanedQuery: string;
  category?: ProductCategory;
  minPrice?: number;
  maxPrice?: number;
}

// Check women BEFORE men so "women"/"womens" never falls through.
const WOMEN_REGEX = /\b(?:women(?:'s|s)?|ladies)\b/gi;
const KID_REGEX = /\b(?:kid(?:'s|s)?|children(?:'s)?)\b/gi;
const MEN_REGEX = /\bmen(?:'s|s)?\b/gi;

const MAX_PRICE_REGEX =
  /\b(?:under|below|less\s+than|up\s*to|upto|max(?:imum)?)\s*(?:₹|rs\.?|inr)?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\b/gi;
const MIN_PRICE_REGEX =
  /\b(?:above|over|more\s+than|min(?:imum)?)\s*(?:₹|rs\.?|inr)?\s*([0-9][0-9,]*(?:\.[0-9]+)?)\b/gi;

function parseLastPrice(regex: RegExp, input: string): number | undefined {
  regex.lastIndex = 0;
  let last: number | undefined;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(input)) !== null) {
    const num = Number(match[1].replace(/,/g, ''));
    if (Number.isFinite(num) && num >= 0) {
      last = num;
    }
  }
  return last;
}

export function parseSearchQuery(rawQuery: string): ParsedSearchQuery {
  const original = rawQuery.trim();
  let working = original;

  let category: ProductCategory | undefined;
  WOMEN_REGEX.lastIndex = 0;
  KID_REGEX.lastIndex = 0;
  MEN_REGEX.lastIndex = 0;

  if (WOMEN_REGEX.test(working)) {
    category = 'women';
    working = working.replace(WOMEN_REGEX, ' ');
  } else if (KID_REGEX.test(working)) {
    category = 'kid';
    working = working.replace(KID_REGEX, ' ');
  } else if (MEN_REGEX.test(working)) {
    category = 'men';
    working = working.replace(MEN_REGEX, ' ');
  }

  let maxPrice = parseLastPrice(MAX_PRICE_REGEX, working);
  let minPrice = parseLastPrice(MIN_PRICE_REGEX, working);

  working = working.replace(MAX_PRICE_REGEX, ' ');
  working = working.replace(MIN_PRICE_REGEX, ' ');

  if (
    minPrice !== undefined &&
    maxPrice !== undefined &&
    minPrice > maxPrice
  ) {
    // Discard contradictory extracted bounds rather than failing the user's query.
    minPrice = undefined;
    maxPrice = undefined;
  }

  // Clean leftover whitespace and trailing dangling preposition (e.g. "jacket for ").
  const cleaned = working
    .replace(/\s+/g, ' ')
    .replace(/\b(?:for|in|with)\s*$/i, '')
    .trim();

  return {
    cleanedQuery: cleaned || original,
    ...(category ? { category } : {}),
    ...(minPrice !== undefined ? { minPrice } : {}),
    ...(maxPrice !== undefined ? { maxPrice } : {}),
  };
}
