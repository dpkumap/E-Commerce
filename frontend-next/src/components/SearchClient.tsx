'use client';

import { useRouter } from 'next/navigation';
import { Search, Sparkles } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError, semanticSearchProducts } from '@/lib/api';
import type { Product, ProductCategory } from '@/lib/types';
import { ProductCard } from './ProductCard';

export function SearchClient({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initialQuery);
  const [category, setCategory] = useState<ProductCategory | ''>('');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStockOnly, setInStockOnly] = useState(true);
  const [results, setResults] = useState<Product[]>([]);
  const [searchedQuery, setSearchedQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runSearch = useCallback(
    async (queryText: string) => {
      const trimmed = queryText.trim();
      if (!trimmed) {
        setResults([]);
        setSearchedQuery('');
        setError(null);
        return;
      }

      setLoading(true);
      setError(null);
      try {
        const parsedMin = minPrice.trim() ? Number(minPrice) : undefined;
        const parsedMax = maxPrice.trim() ? Number(maxPrice) : undefined;
        const res = await semanticSearchProducts({
          q: trimmed,
          category: category || undefined,
          minPrice:
            parsedMin !== undefined && Number.isFinite(parsedMin)
              ? parsedMin
              : undefined,
          maxPrice:
            parsedMax !== undefined && Number.isFinite(parsedMax)
              ? parsedMax
              : undefined,
          limit: 12,
          inStockOnly,
        });
        setResults(res.results);
        setSearchedQuery(res.query);
      } catch (err) {
        if (err instanceof ApiError) {
          setError(err.message);
        } else {
          setError('Semantic search is temporarily unavailable.');
        }
        setResults([]);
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
    if (trimmed) {
      router.replace(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.replace('/search');
    }
    void runSearch(trimmed);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 rounded-3xl bg-gradient-to-br from-[#333333] via-[#2b2b2b] to-[#1f1f1f] px-6 py-10 text-white sm:px-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#FFD700]/15 px-3 py-1 text-xs font-semibold text-[#FFD700]">
          <Sparkles className="h-3.5 w-3.5" />
          Powered by Gemini Vector Search
        </div>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
          Natural-Language Product Search
        </h1>
        <p className="mt-2 max-w-xl text-sm text-neutral-300">
          Describe what you want in plain English — like &ldquo;slim fit bomber
          jacket for men under 1500&rdquo; or &ldquo;black winter hoodie for
          kids&rdquo;.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="flex flex-1 items-center rounded-full bg-white px-4 py-3 text-[#333333]">
              <Search className="mr-2.5 h-5 w-5 shrink-0 text-neutral-400" />
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search by style, occasion, color, or budget…"
                aria-label="Semantic search query"
                className="w-full bg-transparent text-sm outline-none placeholder:text-neutral-400"
              />
            </div>
            <button
              type="submit"
              disabled={loading || !q.trim()}
              className="rounded-full bg-[#FFD700] px-8 py-3 text-sm font-bold text-[#333333] transition hover:bg-[#e6c200] disabled:opacity-50"
            >
              {loading ? 'Searching…' : 'Search'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as ProductCategory | '')
              }
              aria-label="Category filter"
              className="rounded-full border border-white/20 bg-white/10 px-4 py-2 text-white outline-none"
            >
              <option value="" className="text-[#333333]">
                All Categories
              </option>
              <option value="men" className="text-[#333333]">
                Men
              </option>
              <option value="women" className="text-[#333333]">
                Women
              </option>
              <option value="kid" className="text-[#333333]">
                Kids
              </option>
            </select>

            <input
              type="number"
              min={0}
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              placeholder="Min ₹"
              aria-label="Minimum price"
              className="w-28 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-white placeholder:text-neutral-400 outline-none"
            />
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              placeholder="Max ₹"
              aria-label="Maximum price"
              className="w-28 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-white placeholder:text-neutral-400 outline-none"
            />

            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-white">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => setInStockOnly(e.target.checked)}
                className="accent-[#FFD700]"
              />
              In stock only
            </label>
          </div>
        </form>
      </div>

      {error && (
        <div className="mb-6 rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="aspect-[4/5] animate-pulse rounded-2xl bg-neutral-200"
            />
          ))}
        </div>
      ) : searchedQuery ? (
        <>
          <p className="mb-5 text-sm text-neutral-600">
            Found{' '}
            <span className="font-semibold text-[#333333]">
              {results.length}
            </span>{' '}
            {results.length === 1 ? 'result' : 'results'} for &ldquo;
            <span className="font-medium text-[#333333]">{searchedQuery}</span>
            &rdquo;
          </p>

          {results.length === 0 ? (
            <div className="rounded-2xl border border-neutral-200 bg-white p-12 text-center text-sm text-neutral-500">
              No matching products found. Try adjusting your query or relaxing
              price/stock filters.
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
              {results.map((product) => (
                <ProductCard key={product.id} product={product} showScore />
              ))}
            </div>
          )}
        </>
      ) : (
        <div className="rounded-2xl border border-dashed border-neutral-300 bg-neutral-50 p-10 text-center">
          <p className="text-sm font-medium text-[#333333]">
            Try one of these searches:
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {[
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
                className="rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-xs font-medium text-[#333333] transition hover:border-[#333333] hover:bg-[#FFD700]/20"
              >
                {sample}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
