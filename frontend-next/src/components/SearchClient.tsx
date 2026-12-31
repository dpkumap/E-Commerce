'use client';

import { useRouter } from 'next/navigation';
import { SearchX, SlidersHorizontal, X } from 'lucide-react';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { ApiError, semanticSearchProducts } from '@/lib/api';
import { formatINR, getCategoryLabel } from '@/lib/format';
import type {
  Product,
  ProductCategory,
  SemanticSearchAppliedFilters,
} from '@/lib/types';
import { NavbarSearch } from './NavbarSearch';
import { ProductCard } from './ProductCard';

interface SearchOverrides {
  category?: ProductCategory | '';
  minPrice?: string;
  maxPrice?: string;
}

const SUGGESTED_QUERIES = [
  'linen shirt for men',
  'pleated dress for women',
  'bandhgala jacket',
  'kids festive kurta',
];

export function SearchClient({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const [category, setCategory] = useState<ProductCategory | ''>('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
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
          inStockOnly: true,
        });

        setResults(res.results);
        setSearchedQuery(res.query);
        setAppliedFilters(res.appliedFilters ?? {});
      } catch (err) {
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Search is temporarily unavailable. Please try again.');
        }
        setResults([]);
        setAppliedFilters({});
      } finally {
        setLoading(false);
      }
    },
    [category, minPrice, maxPrice],
  );

  useEffect(() => {
    if (initialQuery.trim()) {
      void runSearch(initialQuery);
    } else {
      setResults([]);
      setSearchedQuery('');
      setAppliedFilters({});
      setError(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleResetFilters = () => {
    setCategory('');
    setMinPrice('');
    setMaxPrice('');
    if (initialQuery.trim()) {
      void runSearch(initialQuery.trim(), {
        category: '',
        minPrice: '',
        maxPrice: '',
      });
    } else {
      setAppliedFilters({});
    }
  };

  // Only surface inferred pills when the user didn't already set that filter manually.
  const inferredCategory =
    !category && appliedFilters.category ? appliedFilters.category : undefined;
  const inferredMin =
    !minPrice.trim() && appliedFilters.minPrice !== undefined
      ? appliedFilters.minPrice
      : undefined;
  const inferredMax =
    !maxPrice.trim() && appliedFilters.maxPrice !== undefined
      ? appliedFilters.maxPrice
      : undefined;

  const hasExplicitFilters =
    Boolean(category) ||
    Boolean(minPrice.trim()) ||
    Boolean(maxPrice.trim());

  const activeQuery = initialQuery.trim();

  return (
    <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-12">
      {/* Compact Header */}
      <div className="flex flex-col gap-4 pb-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1E1E1E] sm:text-3xl dark:text-[#F5F3EF]">
            {activeQuery ? (
              <>
                Results for{' '}
                <span className="italic">&ldquo;{activeQuery}&rdquo;</span>
              </>
            ) : (
              'Search CrownMode'
            )}
          </h1>

          {searchedQuery && !loading && (
            <p className="text-sm font-medium text-[#74706A] tabular-nums dark:text-[#AAA69E]">
              {results.length} {results.length === 1 ? 'product' : 'products'}
            </p>
          )}
        </div>

        {/* Inline search bar on mobile/tablet (desktop already has it in Navbar) or when landing on /search with no query */}
        <div className={activeQuery ? 'max-w-xl lg:hidden' : 'max-w-xl'}>
          <Suspense fallback={null}>
            <NavbarSearch variant="page" initialValue={initialQuery} />
          </Suspense>
        </div>
      </div>

      {/* Single Slim Filter Bar */}
      {activeQuery && (
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-y border-[#E6E3DC] py-3.5 dark:border-[#383838]">
          <div className="flex flex-wrap items-center gap-3">
            <span className="hidden items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#74706A] sm:inline-flex dark:text-[#AAA69E]">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Filter
            </span>

            <select
              aria-label="Filter by category"
              value={category}
              onChange={(e) => {
                const next = e.target.value as ProductCategory | '';
                setCategory(next);
                void runSearch(activeQuery, { category: next });
              }}
              className="rounded-lg border border-[#E6E3DC] bg-white px-3 py-1.5 text-xs font-semibold text-[#1E1E1E] outline-none focus:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]"
            >
              <option value="">All Categories</option>
              <option value="men">Men</option>
              <option value="women">Women</option>
              <option value="kid">Kids</option>
            </select>

            <div className="flex items-center gap-1.5">
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                onBlur={() => void runSearch(activeQuery)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void runSearch(activeQuery);
                }}
                placeholder="Min ₹"
                aria-label="Minimum price in rupees"
                className="w-20 rounded-lg border border-[#E6E3DC] bg-white px-2.5 py-1.5 text-xs text-[#1E1E1E] tabular-nums outline-none focus:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]"
              />
              <span className="text-xs text-[#74706A] dark:text-[#AAA69E]">
                –
              </span>
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                onBlur={() => void runSearch(activeQuery)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void runSearch(activeQuery);
                }}
                placeholder="Max ₹"
                aria-label="Maximum price in rupees"
                className="w-20 rounded-lg border border-[#E6E3DC] bg-white px-2.5 py-1.5 text-xs text-[#1E1E1E] tabular-nums outline-none focus:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]"
              />
            </div>

            {/* Subtle inferred pills only when extracted from natural-language query */}
            {inferredCategory && (
              <span className="rounded-full bg-[#EFECE6] px-2.5 py-1 text-[11px] font-medium text-[#1E1E1E] dark:bg-[#2A2A2A] dark:text-[#F5F3EF]">
                {getCategoryLabel(inferredCategory)}
              </span>
            )}
            {inferredMin !== undefined && (
              <span className="rounded-full bg-[#EFECE6] px-2.5 py-1 font-mono text-[11px] font-medium text-[#1E1E1E] tabular-nums dark:bg-[#2A2A2A] dark:text-[#F5F3EF]">
                From {formatINR(inferredMin)}
              </span>
            )}
            {inferredMax !== undefined && (
              <span className="rounded-full bg-[#EFECE6] px-2.5 py-1 font-mono text-[11px] font-medium text-[#1E1E1E] tabular-nums dark:bg-[#2A2A2A] dark:text-[#F5F3EF]">
                Under {formatINR(inferredMax)}
              </span>
            )}
          </div>

          {hasExplicitFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#74706A] transition-colors hover:text-[#1E1E1E] dark:text-[#AAA69E] dark:hover:text-[#F5F3EF]"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear filters
            </button>
          )}
        </div>
      )}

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
              className="overflow-hidden rounded-xl border border-[#E6E3DC] bg-white dark:border-[#383838] dark:bg-[#222222]"
            >
              <div className="aspect-[3/4] w-full animate-pulse bg-[#EFECE6] dark:bg-[#2A2A2A]" />
              <div className="space-y-2.5 p-4">
                <div className="h-3 w-16 animate-pulse rounded bg-[#EFECE6] dark:bg-[#2A2A2A]" />
                <div className="h-4 w-full animate-pulse rounded bg-[#EFECE6] dark:bg-[#2A2A2A]" />
                <div className="h-4 w-24 animate-pulse rounded bg-[#EFECE6] dark:bg-[#2A2A2A]" />
              </div>
            </div>
          ))}
        </div>
      ) : activeQuery ? (
        results.length === 0 && !error ? (
          <div className="flex flex-col items-center justify-center gap-4 rounded-xl border border-[#E6E3DC] bg-white px-6 py-16 text-center dark:border-[#383838] dark:bg-[#222222]">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#EFECE6] text-[#C9A227] dark:bg-[#2A2A2A]">
              <SearchX className="h-6 w-6" />
            </div>
            <h2 className="font-display text-2xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              No matching styles found
            </h2>
            <p className="max-w-md text-sm text-[#74706A] dark:text-[#AAA69E]">
              Try broadening your query or clearing your category or price
              filters.
            </p>
            <button
              type="button"
              onClick={handleResetFilters}
              className="mt-2 rounded-lg bg-[#1E1E1E] px-6 py-2.5 text-sm font-semibold text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {results.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )
      ) : (
        <div className="rounded-xl border border-[#E6E3DC] bg-white p-8 sm:p-10 dark:border-[#383838] dark:bg-[#222222]">
          <p className="text-xs font-semibold uppercase tracking-[0.1em] text-[#74706A] dark:text-[#AAA69E]">
            Popular Searches
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {SUGGESTED_QUERIES.map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() =>
                  router.push(`/search?q=${encodeURIComponent(sample)}`)
                }
                className="rounded-full border border-[#E6E3DC] bg-[#F8F7F4] px-4 py-2 text-xs font-medium text-[#1E1E1E] transition-colors hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF]"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
