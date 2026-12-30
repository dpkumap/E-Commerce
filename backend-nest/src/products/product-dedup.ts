export interface DeduplicableProduct {
  name: string;
  score?: number | null;
}

/**
 * Deduplicates product results by normalized name, keeping the highest score per name
 * and returning items ordered descending by score.
 */
export function deduplicateProductsByName<T extends DeduplicableProduct>(
  items: ReadonlyArray<T>,
): T[] {
  const bestByName = new Map<string, T>();

  for (const item of items) {
    const key = item.name.trim().toLowerCase();
    const existing = bestByName.get(key);
    const currentScore =
      typeof item.score === 'number' ? item.score : -Infinity;
    const existingScore =
      existing && typeof existing.score === 'number'
        ? existing.score
        : -Infinity;

    if (!existing || currentScore > existingScore) {
      bestByName.set(key, item);
    }
  }

  return Array.from(bestByName.values()).sort((a, b) => {
    const scoreA = typeof a.score === 'number' ? a.score : -Infinity;
    const scoreB = typeof b.score === 'number' ? b.score : -Infinity;
    return scoreB - scoreA;
  });
}
