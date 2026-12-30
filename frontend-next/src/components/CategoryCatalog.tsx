'use client';

import Image from 'next/image';
import { Crown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { formatINR } from '@/lib/format';
import type { Product } from '@/lib/types';
import { ProductCard } from './ProductCard';

type SortMode = 'newest' | 'price-asc' | 'price-desc';

export function CategoryCatalog({
  eyebrow = 'CROWNMODE COLLECTION',
  title,
  subtitle,
  descriptor,
  bannerSrc,
  initialProducts,
  unavailable,
}: {
  eyebrow?: string;
  title: string;
  subtitle: string;
  descriptor?: string;
  bannerSrc?: string;
  initialProducts: Product[];
  unavailable: boolean;
}) {
  const [sort, setSort] = useState<SortMode>('newest');

  const sortedProducts = useMemo(() => {
    const list = [...initialProducts];
    if (sort === 'price-asc') {
      list.sort((a, b) => a.new_price - b.new_price);
    } else if (sort === 'price-desc') {
      list.sort((a, b) => b.new_price - a.new_price);
    } else {
      list.sort((a, b) => {
        const da = a.date ? new Date(a.date).getTime() : 0;
        const db = b.date ? new Date(b.date).getTime() : 0;
        return db - da;
      });
    }
    return list;
  }, [initialProducts, sort]);

  const minPrice = useMemo(() => {
    if (initialProducts.length === 0) return null;
    return Math.min(...initialProducts.map((p) => p.new_price));
  }, [initialProducts]);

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
            {sortedProducts.length}{' '}
            {sortedProducts.length === 1 ? 'product' : 'products'}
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
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="rounded-lg border border-[#E6E3DC] bg-white px-4 py-2 text-xs font-semibold text-[#1E1E1E] outline-none focus:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]"
          >
            <option value="newest">Newest</option>
            <option value="price-asc">Price Low–High</option>
            <option value="price-desc">Price High–Low</option>
          </select>
        </div>
      </div>

      {unavailable ? (
        <div className="rounded-xl border border-[#C9A227]/40 bg-[#EFECE6] p-8 text-center text-sm text-[#1E1E1E] dark:bg-[#222222] dark:text-[#F5F3EF]">
          Could not load products right now. Please make sure{' '}
          <code className="font-mono text-xs">backend-nest</code> is running and
          refresh the page.
        </div>
      ) : sortedProducts.length === 0 ? (
        <div className="rounded-xl border border-[#E6E3DC] bg-white p-12 text-center text-sm text-[#74706A] dark:border-[#383838] dark:bg-[#222222] dark:text-[#AAA69E]">
          No products found in this category yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
          {sortedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
