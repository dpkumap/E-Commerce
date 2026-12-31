'use client';

import Image from 'next/image';
import { useInfiniteQuery } from '@tanstack/react-query';
import { ArrowUp, Crown, Loader2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { fetchCatalogPage } from '@/lib/api';
import {
  CATALOG_AUTO_LOAD_PAGES,
  CATALOG_PAGE_SIZE,
} from '@/lib/catalog-config';
import { formatINR } from '@/lib/format';
import type {
  CatalogSortMode,
  PaginatedCatalogResponse,
  Product,
  ProductCategory,
} from '@/lib/types';
import { ProductCard } from './ProductCard';

export function CategoryCatalog({
  category,
  eyebrow = 'CROWNMODE COLLECTION',
  title,
  subtitle,
  descriptor,
  bannerSrc,
  initialPage,
  unavailable,
}: {
  category: ProductCategory;
  eyebrow?: string;
  title: string;
  subtitle: string;
  descriptor?: string;
  bannerSrc?: string;
  initialPage: PaginatedCatalogResponse;
  unavailable: boolean;
}) {
  const [sort, setSort] = useState<CatalogSortMode>('newest');
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  const isInitialSort = sort === 'newest';

  const {
    data,
    error,
    isLoading,
    isFetchingNextPage,
    isFetchNextPageError,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteQuery({
    queryKey: ['catalog', category, sort, CATALOG_PAGE_SIZE],
    initialPageParam: 1,
    queryFn: ({ pageParam }) =>
      fetchCatalogPage({
        category,
        available: true,
        sort,
        page: pageParam,
        limit: CATALOG_PAGE_SIZE,
      }),
    getNextPageParam: (lastPage) =>
      lastPage.hasMore ? lastPage.page + 1 : undefined,
    initialData:
      isInitialSort && !unavailable
        ? {
            pages: [initialPage],
            pageParams: [1],
          }
        : undefined,
    // Keep SSR page fresh on mount when backend was unavailable so user can retry cleanly.
    enabled: !(isInitialSort && unavailable),
  });

  const pages = useMemo(() => data?.pages ?? [], [data]);
  const loadedPageCount = pages.length;

  // Deduplicate across pages in case products are added or shifted while paginating.
  const products = useMemo(() => {
    const seen = new Set<number>();
    const merged: Product[] = [];
    for (const page of pages) {
      for (const item of page.items) {
        if (seen.has(item.id)) continue;
        seen.add(item.id);
        merged.push(item);
      }
    }
    return merged;
  }, [pages]);

  const totalCount =
    pages[0]?.total ?? (isInitialSort ? initialPage.total : 0);
  const minPrice =
    pages[0]?.minPrice ?? (isInitialSort ? initialPage.minPrice : null);

  const canAutoLoad =
    Boolean(hasNextPage) &&
    loadedPageCount < CATALOG_AUTO_LOAD_PAGES &&
    !isFetchingNextPage &&
    !isFetchNextPageError;

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !canAutoLoad) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          void fetchNextPage();
        }
      },
      { rootMargin: '240px 0px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [canAutoLoad, fetchNextPage]);

  const showLoadMoreButton =
    Boolean(hasNextPage) &&
    loadedPageCount >= CATALOG_AUTO_LOAD_PAGES &&
    !isFetchingNextPage;

  const showInitialUnavailable = isInitialSort && unavailable && products.length === 0;
  const showSortError = Boolean(error) && products.length === 0 && !isFetchNextPageError;

  return (
    <div className="mx-auto max-w-[1440px] px-4 pb-16 pt-5 sm:px-6 sm:pt-6 lg:px-12">
      {/* Editorial Category Banner */}
      <section className="mb-8 grid overflow-hidden rounded-xl border border-[#383838] bg-[#171717] lg:grid-cols-12">
        <div
          className={`flex flex-col justify-between gap-6 p-6 sm:p-10 ${
            bannerSrc ? 'lg:col-span-8' : 'lg:col-span-12 lg:py-12'
          }`}
        >
          <div className="flex max-w-2xl flex-col gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D4B13E]">
              {eyebrow}
            </span>
            <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-[#F5F3EF] sm:text-5xl">
              {title}
            </h1>
            <p className="max-w-lg text-sm leading-relaxed text-[#AAA69E] sm:text-base">
              {subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            {minPrice !== null && (
              <div className="rounded-lg border border-[#383838] bg-[#222222] px-5 py-3">
                <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#D4B13E]">
                  Season Edit
                </span>
                <p className="mt-0.5 text-sm font-semibold text-[#F5F3EF] tabular-nums">
                  Starting at {formatINR(minPrice)}
                </p>
              </div>
            )}

            {!bannerSrc && (
              <div className="hidden items-center gap-2 rounded-full border border-[#383838] bg-[#222222] px-4 py-2 text-xs font-semibold uppercase tracking-[0.12em] text-[#D4B13E] sm:inline-flex">
                <Crown className="h-3.5 w-3.5" aria-hidden="true" />
                Everyday Capsule
              </div>
            )}
          </div>
        </div>

        {bannerSrc && (
          <div className="relative min-h-[260px] w-full overflow-hidden bg-[#222222] sm:min-h-[300px] lg:col-span-4 lg:min-h-[340px]">
            <Image
              src={bannerSrc}
              alt={title}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 33vw"
              className="object-cover object-top"
            />
          </div>
        )}
      </section>

      {/* Live Product Count & Sort Toolbar */}
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-y border-[#E6E3DC] py-4 dark:border-[#383838]">
        <div className="flex items-center gap-3 text-sm">
          <p className="font-semibold text-[#1E1E1E] tabular-nums dark:text-[#F5F3EF]">
            {totalCount} {totalCount === 1 ? 'product' : 'products'}
          </p>
          {descriptor && (
            <>
              <span
                className="text-[#E6E3DC] dark:text-[#383838]"
                aria-hidden="true"
              >
                |
              </span>
              <span className="hidden text-[#74706A] sm:inline dark:text-[#AAA69E]">
                {descriptor}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-3">
          <label
            htmlFor="category-sort-select"
            className="text-xs font-semibold uppercase tracking-[0.08em] text-[#74706A] dark:text-[#AAA69E]"
          >
            Sort By
          </label>
          <select
            id="category-sort-select"
            value={sort}
            onChange={(e) => setSort(e.target.value as CatalogSortMode)}
            className="rounded-lg border border-[#E6E3DC] bg-white px-4 py-2 text-xs font-semibold text-[#1E1E1E] outline-none focus:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]"
          >
            <option value="newest">Newest</option>
            <option value="price-asc">Price Low–High</option>
            <option value="price-desc">Price High–Low</option>
          </select>
        </div>
      </div>

      {showInitialUnavailable || showSortError ? (
        <div className="rounded-xl border border-[#C9A227]/40 bg-[#EFECE6] p-8 text-center text-sm text-[#1E1E1E] dark:bg-[#222222] dark:text-[#F5F3EF]">
          <p>
            Could not load products right now. Please make sure{' '}
            <code className="font-mono text-xs">backend-nest</code> is running
            and try again.
          </p>
          {!showInitialUnavailable && (
            <button
              type="button"
              onClick={() => void refetch()}
              className="mt-4 rounded-lg border border-[#1E1E1E] bg-[#1E1E1E] px-5 py-2 text-xs font-semibold uppercase tracking-wide text-[#F5F3EF] transition-opacity hover:opacity-90 dark:border-[#C9A227] dark:bg-[#C9A227] dark:text-[#171717]"
            >
              Retry
            </button>
          )}
        </div>
      ) : isLoading ? (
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
      ) : products.length === 0 ? (
        <div className="rounded-xl border border-[#E6E3DC] bg-white p-12 text-center text-sm text-[#74706A] dark:border-[#383838] dark:bg-[#222222] dark:text-[#AAA69E]">
          No products found in this category yet.
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>

          {/* Invisible sentinel triggers auto-load only while below CATALOG_AUTO_LOAD_PAGES */}
          {canAutoLoad && <div ref={sentinelRef} className="h-px w-full" />}

          {/* Footer pagination status / hybrid Load More control */}
          <div className="mt-10 flex flex-col items-center gap-3 text-center">
            {totalCount > 0 && (
              <p className="text-xs font-medium tracking-wide text-[#74706A] tabular-nums dark:text-[#AAA69E]">
                Showing {products.length} of {totalCount}{' '}
                {totalCount === 1 ? 'product' : 'products'}
              </p>
            )}

            {isFetchingNextPage && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-[#E6E3DC] bg-white px-5 py-2.5 text-xs font-semibold text-[#1E1E1E] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]">
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-[#C9A227]"
                  aria-hidden="true"
                />
                Loading more styles…
              </div>
            )}

            {isFetchNextPageError && (
              <button
                type="button"
                onClick={() => void fetchNextPage()}
                className="rounded-lg border border-[#B42318]/40 bg-white px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#B42318] transition-colors hover:border-[#B42318] dark:bg-[#222222] dark:text-[#FCA5A5]"
              >
                Failed to load more — Retry
              </button>
            )}

            {showLoadMoreButton && !isFetchNextPageError && (
              <button
                type="button"
                onClick={() => void fetchNextPage()}
                className="rounded-lg border border-[#1E1E1E] bg-[#1E1E1E] px-8 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#F5F3EF] transition-opacity hover:opacity-90 dark:border-[#C9A227] dark:bg-[#F5F3EF] dark:text-[#171717]"
              >
                Load More ({totalCount - products.length} remaining)
              </button>
            )}

            {loadedPageCount > 1 && (
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#74706A] transition-colors hover:text-[#1E1E1E] dark:text-[#AAA69E] dark:hover:text-[#F5F3EF]"
              >
                <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                Back to Top
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
