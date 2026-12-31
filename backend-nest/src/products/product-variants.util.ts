import { BadRequestException } from '@nestjs/common';

export const SIZE_TYPES = [
  'alpha',
  'numeric',
  'footwear',
  'kids',
  'one-size',
  'none',
] as const;
export type SizeType = (typeof SIZE_TYPES)[number];

export const MAX_VARIANTS_PER_PRODUCT = 20;
export const SAFE_SIZE_REGEX = /^[A-Z0-9][A-Z0-9 \-/.]{0,19}$/;

export interface VariantInputLike {
  size: string;
  stock: number;
  sku?: string;
}

export interface NormalizedVariant {
  size: string;
  stock: number;
  sku?: string;
}

export function normalizeSize(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ').toUpperCase();
}

export function isValidSize(raw: string): boolean {
  if (typeof raw !== 'string') return false;
  const normalized = normalizeSize(raw);
  if (!normalized || normalized.length > 20) return false;
  if (
    normalized.includes('::') ||
    normalized.includes('~') ||
    normalized.includes('$')
  ) {
    return false;
  }
  if (/[\s\-/.]$/.test(normalized)) {
    return false;
  }
  return SAFE_SIZE_REGEX.test(normalized);
}

export function rollupStock(variants: ReadonlyArray<{ stock: number }>): number {
  return variants.reduce(
    (sum, v) => sum + (Number.isInteger(v.stock) && v.stock >= 0 ? v.stock : 0),
    0,
  );
}

export function getInStockSizes(
  variants?: ReadonlyArray<{ size: string; stock: number }>,
): string[] {
  if (!Array.isArray(variants) || variants.length === 0) return [];
  return variants.filter((v) => v.stock > 0).map((v) => v.size);
}

export function normalizeAndValidateVariants(
  rawVariants: ReadonlyArray<VariantInputLike>,
): { variants: NormalizedVariant[]; totalStock: number } {
  if (rawVariants.length > MAX_VARIANTS_PER_PRODUCT) {
    throw new BadRequestException(
      `A product can have at most ${MAX_VARIANTS_PER_PRODUCT} size variants.`,
    );
  }

  const seen = new Set<string>();
  const normalized: NormalizedVariant[] = [];

  for (const raw of rawVariants) {
    const size = normalizeSize(String(raw.size ?? ''));
    if (!isValidSize(size)) {
      throw new BadRequestException(
        `Invalid size "${raw.size}". Use letters, numbers, spaces, '-', '/', or '.' (max 20 chars; no '$', '::', or '~').`,
      );
    }

    if (seen.has(size)) {
      throw new BadRequestException(
        `Duplicate variant size "${size}" is not allowed on the same product.`,
      );
    }
    seen.add(size);

    const stock = Number(raw.stock);
    if (!Number.isInteger(stock) || stock < 0) {
      throw new BadRequestException(
        `Stock for size "${size}" must be a non-negative integer.`,
      );
    }

    const sku = raw.sku?.trim();
    if (sku && sku.length > 40) {
      throw new BadRequestException(
        `SKU for size "${size}" must be 40 characters or fewer.`,
      );
    }

    normalized.push({
      size,
      stock,
      ...(sku ? { sku } : {}),
    });
  }

  return {
    variants: normalized,
    totalStock: rollupStock(normalized),
  };
}
