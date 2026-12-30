'use client';

import { useRouter } from 'next/navigation';
import { ArrowRight, SearchX, Sparkles, X } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError, semanticSearchProducts } from '@/lib/api';
import { formatINR, getCategoryLabel } from '@/lib/format';
import type {
  Product,
  ProductCategory,
  SemanticSearchAppliedFilters,
} from '@/lib/types';
import { ProductCard } from './ProductCard';

interface SearchOverrides {
  category?: ProductCategory | '';
  minPrice?: string;
  maxPrice?: string;
  inStockOnly?: boolean;
}

export function SearchClient({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);
  const [category, setCategory] = useState<ProductCategory | ''>('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStockOnly, setInStockOnly] = useState(true);
  const [results, setResults] = useState<Product[]>([]);
  const [searchedQuery, setSearchedQuery] = useState('');
  const [appliedFilters, setAppliedFilters] =
    useState<SemanticSearchAppliedFilters>({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = useCallback(
    async (queryText: string, overrides: SearchOverrides = {}) => {
      const trimmed = queryText.trim();
      const effectiveCategory =
        overrides.category !== undefined ? overrides.category : category;
      const effectiveMinRaw =
        overrides.minPrice !== undefined ? overrides.minPrice : minPrice;
      const effectiveMaxRaw =
        overrides.maxPrice !== undefined ? overrides.maxPrice : maxPrice;
      const effectiveInStock =
        overrides.inStockOnly !== undefined
          ? overrides.inStockOnly
          : inStockOnly;

      if (!trimmed) {
        setResults([]);
        setSearchedQuery('');
        setAppliedFilters({});
        setError(null);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const parsedMin = effectiveMinRaw.trim()
          ? Number(effectiveMinRaw)
          : undefined;
        const parsedMax = effectiveMaxRaw.trim()
          ? Number(effectiveMaxRaw)
          : undefined;

        const res = await semanticSearchProducts({
          q: trimmed,
          category: effectiveCategory || undefined,
          minPrice:
            parsedMin !== undefined && Number.isFinite(parsedMin)
              ? parsedMin
              : undefined,
          maxPrice:
            parsedMax !== undefined && Number.isFinite(parsedMax)
              ? parsedMax
              : undefined,
          limit: 12,
          inStockOnly: effectiveInStock,
        });

        setResults(res.results);
        setSearchedQuery(res.query);
        setAppliedFilters(res.appliedFilters ?? {});
      } catch (err) {
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Semantic search is temporarily unavailable.');
        }
        setResults([]);
        setAppliedFilters({});
      } finally {
        setLoading(false);
      }
    },
    [category, minPrice, maxPrice, inStockOnly],
  );

  useEffect(() => {
    if (initialQuery.trim()) {
      void runSearch(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = q.trim();
    router.replace(
      trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search',
    );
    void runSearch(trimmed);
  };

  const handleResetFilters = () => {
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    setInStockOnly(true);
    if (q.trim()) {
      void runSearch(q.trim(), {
        category: '',
        minPrice: '',
        maxPrice: '',
        inStockOnly: true,
      });
    } else {
      setAppliedFilters({});
    }
  };

  const activeCategoryChip = appliedFilters.category ?? (category || undefined);
  const activeMinChip =
    appliedFilters.minPrice ??
    (minPrice.trim() && Number.isFinite(Number(minPrice))
      ? Number(minPrice)
      : undefined);
  const activeMaxChip =
    appliedFilters.maxPrice ??
    (maxPrice.trim() && Number.isFinite(Number(maxPrice))
      ? Number(maxPrice)
      : undefined);

  const hasAnyChip =
    Boolean(activeCategoryChip) ||
    activeMinChip !== undefined ||
    activeMaxChip !== undefined ||
    inStockOnly;

  return (
    <div>
      {/* Charcoal Natural-Language Search Header Band */}
      <section className="border-b border-[#383838] bg-[#171717] py-10 text-[#F5F3EF] sm:py-12">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-6 px-4 sm:px-6 lg:px-12">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D4B13E]">
              Semantic Style Search
            </span>
            <h1 className="mt-1.5 font-display text-3xl font-semibold tracking-tight text-[#F5F3EF] sm:text-[42px]">
              Find Your Look in Plain Language
            </h1>
          </div>

          <form
            onSubmit={handleSubmit}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <div className="relative flex flex-1 items-center">
              <Sparkles
                className="absolute left-4 h-4 w-4 text-[#C9A227]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Try 'Casual shirts under ₹2,000 for men' or 'Kids hoodie'"
                aria-label="Natural language fashion search"
                className="w-full rounded-lg border border-[#383838] bg-[#222222] py-3.5 pl-11 pr-4 text-sm text-[#F5F3EF] outline-none placeholder:text-[#AAA69E] focus:border-[#C9A227] sm:text-base"
              />
            </div>

            <button
              type="submit"
              disabled={loading || !q.trim()}
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#C9A227] px-7 py-3.5 text-sm font-semibold text-[#1E1E1E] transition-opacity duration-150 hover:opacity-90 disabled:opacity-50"
            >
              <span>{loading ? 'Searching…' : 'Search'}</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </form>

          {/* Parsed / Active Filter Chips */}
          {hasAnyChip && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#AAA69E]">
                {searchedQuery ? 'Parsed Filters:' : 'Active Filters:'}
              </span>

              {activeCategoryChip && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#383838] bg-[#222222] px-3 py-1 text-xs font-medium text-[#F5F3EF]">
                  Category: {getCategoryLabel(activeCategoryChip)}
                  {category && (
                    <button
                      type="button"
                      aria-label="Clear category filter"
                      onClick={() => {
                        setCategory('');
                        if (q.trim()) void runSearch(q.trim(), { category: '' });
                      }}
                      className="text-[#AAA69E] hover:text-[#D4B13E]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </span>
              )}

              {activeMinChip !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#383838] bg-[#222222] px-3 py-1 font-mono text-xs text-[#F5F3EF] tabular-nums">
                  Min {formatINR(activeMinChip)}
                  {minPrice && (
                    <button
                      type="button"
                      aria-label="Clear min price filter"
                      onClick={() => {
                        setMinPrice('');
                        if (q.trim()) void runSearch(q.trim(), { minPrice: '' });
                      }}
                      className="text-[#AAA69E] hover:text-[#D4B13E]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </span>
              )}

              {activeMaxChip !== undefined && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#383838] bg-[#222222] px-3 py-1 font-mono text-xs text-[#F5F3EF] tabular-nums">
                  Max {formatINR(activeMaxChip)}
                  {maxPrice && (
                    <button
                      type="button"
                      aria-label="Clear max price filter"
                      onClick={() => {
                        setMaxPrice('');
                        if (q.trim()) void runSearch(q.trim(), { maxPrice: '' });
                      }}
                      className="text-[#AAA69E] hover:text-[#D4B13E]"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  )}
                </span>
              )}

              {inStockOnly && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C9A227]/60 bg-[#222222] px-3 py-1 text-xs font-medium text-[#D4B13E]">
                  In Stock Only
                  <button
                    type="button"
                    aria-label="Include out of stock items"
                    onClick={() => {
                      setInStockOnly(false);
                      if (q.trim()) {
                        void runSearch(q.trim(), { inStockOnly: false });
                      }
                    }}
                    className="text-[#D4B13E] hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Filter Controls + Results */}
      <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-12">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-6 border-b border-[#E6E3DC] pb-6 dark:border-[#383838]">
          <div className="flex flex-wrap items-end gap-4">
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="search-filter-category"
                className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#74706A] dark:text-[#AAA69E]"
              >
                Category
              </label>
              <select
                id="search-filter-category"
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as ProductCategory | '')
                }
                className="w-36 rounded-lg border border-[#E6E3DC] bg-white px-3 py-2 text-xs font-semibold text-[#1E1E1E] outline-none focus:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]"
              >
                <option value="">All</option>
                <option value="men">Men</option>
                <option value="women">Women</option>
                <option value="kid">Kids</option>
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="search-filter-min"
                className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#74706A] dark:text-[#AAA69E]"
              >
                Min Price (₹)
              </label>
              <input
                id="search-filter-min"
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="0"
                className="w-28 rounded-lg border border-[#E6E3DC] bg-white px-3 py-2 text-xs text-[#1E1E1E] tabular-nums outline-none focus:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]"
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="search-filter-max"
                className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#74706A] dark:text-[#AAA69E]"
              >
                Max Price (₹)
              </label>
              <input
                id="search-filter-max"
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="5000"
                className="w-28 rounded-lg border border-[#E6E3DC] bg-white px-3 py-2 text-xs text-[#1E1E1E] tabular-nums outline-none focus:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]"
              />
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 py-2 text-xs font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="h-4 w-4 accent-[#C9A227]"
              />
              In Stock Only
            </label>
          </div>

          {searchedQuery && !loading && (
            <p className="text-sm font-semibold text-[#1E1E1E] tabular-nums dark:text-[#F5F3EF]">
              {results.length} matching{' '}
              {results.length === 1 ? 'style' : 'styles'}
            </p>
          )}
        </div>

        {error && (
          <div className="mb-6 rounded-xl border border-[#B42318]/30 bg-[#FFF1F2] px-5 py-4 text-sm text-[#B42318] dark:border-[#F87171]/40 dark:bg-[#2A1B1B] dark:text-[#FCA5A5]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="aspect-[3/4] animate-pulse rounded-xl bg-[#EFECE6] dark:bg-[#2A2A2A]"
              />
            ))}
          </div>
        ) : searchedQuery ? (
          results.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-[#E6E3DC] bg-white px-6 py-16 text-center dark:border-[#383838] dark:bg-[#222222]">
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#EFECE6] text-[#C9A227] dark:bg-[#2A2A2A]">
                <SearchX className="h-6 w-6" />
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                No matching pieces found
              </h2>
              <p className="max-w-md text-sm text-[#74706A] dark:text-[#AAA69E]">
                No items matched &ldquo;{searchedQuery}&rdquo; with your current
                category, price, or stock filters.
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="mt-2 rounded-lg bg-[#1E1E1E] px-6 py-2.5 text-sm font-semibold text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
              {results.map((product) => (
                <ProductCard key={product.id} product={product} showScore />
              ))}
            </div>
          )
        ) : (
          <div className="rounded-xl border border-dashed border-[#E6E3DC] bg-white p-10 text-center dark:border-[#383838] dark:bg-[#222222]">
            <p className="text-sm font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              Try a natural-language search
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {[
                'casual shirts under 2000 mens',
                'bomber jacket for men under 1500',
                'kids hooded sweatshirt',
                'stylish women jacket',
              ].map((sample) => (
                <button
                  key={sample}
                  type="button"
                  onClick={() => {
                    setQ(sample);
                    router.replace(`/search?q=${encodeURIComponent(sample)}`);
                    void runSearch(sample);
                  }}
                  className="rounded-full border border-[#E6E3DC] bg-[#F8F7F4] px-4 py-2 text-xs font-medium text-[#1E1E1E] transition-colors hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF]"
                >
                  {sample}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
