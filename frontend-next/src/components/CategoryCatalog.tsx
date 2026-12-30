'use client';

import Image from 'next/image';
import { useMemo, useState } from 'react';
import type { Product } from '@/lib/types';
import { ProductCard } from './ProductCard';

type SortMode = 'newest' | 'price-asc' | 'price-desc';

export function CategoryCatalog({
  title,
  subtitle,
  bannerSrc,
  initialProducts,
  unavailable,
}: {
  title: string;
  subtitle: string;
  bannerSrc: string;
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

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Banner */}
      <div className="relative mb-8 h-48 overflow-hidden rounded-3xl bg-neutral-100 sm:h-64">
        <Image
          src={bannerSrc}
          alt={title}
          fill
          priority
          sizes="(max-width: 1280px) 100vw, 1280px"
          className="object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#333333]/80 via-[#333333]/35 to-transparent" />
        <div className="relative flex h-full flex-col justify-center px-6 sm:px-10">
          <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            {title}
          </h1>
          <p className="mt-2 max-w-md text-sm text-neutral-200">{subtitle}</p>
        </div>
      </div>

      {/* Count & sort bar */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
        <p className="text-sm text-neutral-600">
          Showing{' '}
          <span className="font-semibold text-[#333333]">
            {sortedProducts.length}
          </span>{' '}
          {sortedProducts.length === 1 ? 'product' : 'products'}
        </p>

        <div className="flex items-center gap-2">
          <label htmlFor="sort-select" className="text-xs font-medium text-neutral-500">
            Sort by
          </label>
          <select
            id="sort-select"
            value={sort}
            onChange={(e) => setSort(e.target.value as SortMode)}
            className="rounded-full border border-neutral-300 bg-white px-4 py-1.5 text-sm text-[#333333] outline-none focus:border-[#333333]"
          >
            <option value="newest">Newest</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      {unavailable ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-8 text-center text-sm text-amber-900">
          Could not load products right now. Please make sure the backend API is
          running and refresh the page.
        </div>
      ) : sortedProducts.length === 0 ? (
        <div className="rounded-2xl border border-neutral-200 bg-white p-12 text-center text-sm text-neutral-500">
          No products found in this category yet.
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
          {sortedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
