import { isValidSize, normalizeSize } from '../products/product-variants.util';

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export function buildCartKey(productId: number, size?: string): string {
  if (!Number.isInteger(productId) || productId < 1) {
    throw new Error(`Invalid productId for cart key: ${productId}`);
  }
  if (!size) {
    return String(productId);
  }
  const normalized = normalizeSize(size);
  if (!isValidSize(normalized)) {
    throw new Error(`Invalid size for cart key: "${size}"`);
  }
  // Encode `.` as `~` so footwear half-sizes (e.g. "UK 8.5") never create nested Mongo paths.
  const encodedSize = normalized.replace(/\./g, '~');
  return `${productId}::${encodedSize}`;
}

export function parseCartKey(
  key: string,
): { productId: number; size?: string } | null {
  if (typeof key !== 'string') return null;
  const trimmed = key.trim();
  if (!trimmed || FORBIDDEN_KEYS.has(trimmed)) return null;

  const separatorIdx = trimmed.indexOf('::');
  if (separatorIdx === -1) {
    if (!/^[1-9][0-9]*$/.test(trimmed)) return null;
    const productId = Number(trimmed);
    return Number.isSafeInteger(productId) && productId >= 1
      ? { productId }
      : null;
  }

  // Reject multiple `::` delimiters
  if (trimmed.indexOf('::', separatorIdx + 2) !== -1) {
    return null;
  }

  const rawId = trimmed.slice(0, separatorIdx);
  const rawEncodedSize = trimmed.slice(separatorIdx + 2);
  if (!/^[1-9][0-9]*$/.test(rawId) || !rawEncodedSize) return null;
  if (FORBIDDEN_KEYS.has(rawEncodedSize.toLowerCase())) return null;
  if (rawEncodedSize.includes('.')) return null;

  const productId = Number(rawId);
  if (!Number.isSafeInteger(productId) || productId < 1) return null;

  const decodedSize = rawEncodedSize.replace(/~/g, '.');
  if (!isValidSize(decodedSize)) return null;

  return {
    productId,
    size: normalizeSize(decodedSize),
  };
}
