'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Check, Minus, Plus, ShoppingBag, Tag } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '@/context/CartContext';
import {
  formatINR,
  getCategoryLabel,
  getDiscountPercent,
} from '@/lib/format';
import type { Product } from '@/lib/types';
import { StockBadge } from './StockBadge';
import { WishlistHeartButton } from './WishlistHeartButton';

export function ProductDetailClient({ product }: { product: Product }) {
  const { addToCart } = useCart();
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOutOfStock = !product.available || product.stock <= 0;
  const maxQty = Math.min(Math.max(product.stock, 1), 20);
  const discount = getDiscountPercent(product.old_price, product.new_price);

  const categoryHref =
    product.category === 'men'
      ? '/mens'
      : product.category === 'women'
        ? '/womens'
        : '/kids';

  const handleAdd = async () => {
    if (isOutOfStock || adding) return;
    setAdding(true);
    setError(null);
    setAdded(false);
    try {
      await addToCart(product.id, quantity);
      setAdded(true);
      setTimeout(() => setAdded(false), 2500);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not add item to cart.',
      );
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-12 lg:py-12">
      {/* Breadcrumb */}
      <nav
        aria-label="Breadcrumb"
        className="mb-6 flex items-center gap-2 text-xs font-medium tracking-wide text-[#74706A] sm:mb-8 dark:text-[#AAA69E]"
      >
        <Link
          href="/"
          className="transition-colors hover:text-[#1E1E1E] dark:hover:text-[#F5F3EF]"
        >
          Home
        </Link>
        <span aria-hidden="true">/</span>
        <Link
          href={categoryHref}
          className="transition-colors hover:text-[#1E1E1E] dark:hover:text-[#F5F3EF]"
        >
          {getCategoryLabel(product.category)}
        </Link>
        <span aria-hidden="true">/</span>
        <span className="line-clamp-1 text-[#1E1E1E] dark:text-[#F5F3EF]">
          {product.name}
        </span>
      </nav>

      {/* 12-Column Editorial Product Detail Split */}
      <div className="grid gap-8 lg:grid-cols-12 lg:items-start lg:gap-12">
        {/* Left: Portrait Product Frame (7 cols on desktop) */}
        <div className="min-w-0 lg:col-span-7">
          <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl border border-[#E6E3DC] bg-[#EFECE6] dark:border-[#383838] dark:bg-[#2A2A2A]">
            <Image
              src={product.image}
              alt={product.name}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 58vw"
              className="object-cover object-top"
            />
            {discount > 0 && (
              <span className="absolute left-4 top-4 inline-flex items-center rounded-sm border border-[#E6E3DC] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#1E1E1E] tabular-nums dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]">
                {discount}% OFF
              </span>
            )}
          </div>
        </div>

        {/* Right: Editorial Details & Purchase Controls (5 cols on desktop) */}
        <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-28 lg:col-span-5">
          {/* Header, Title & Pricing */}
          <div className="flex flex-col gap-3 border-b border-[#E6E3DC] pb-6 dark:border-[#383838]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
                CrownMode &bull; {getCategoryLabel(product.category)}
              </span>
              <StockBadge
                stock={product.stock}
                available={product.available}
                className="border border-[#E6E3DC] bg-white px-2.5 py-0.5 dark:border-[#383838] dark:bg-[#222222]"
              />
            </div>

            <h1 className="font-display text-[28px] font-semibold leading-tight tracking-tight text-[#1E1E1E] sm:text-[36px] lg:text-[40px] dark:text-[#F5F3EF]">
              {product.name}
            </h1>

            <div className="flex flex-wrap items-baseline gap-3 pt-1 tabular-nums">
              <span className="text-2xl font-semibold text-[#1E1E1E] sm:text-3xl dark:text-[#F5F3EF]">
                {formatINR(product.new_price)}
              </span>
              {product.old_price > product.new_price && (
                <>
                  <span className="text-base text-[#74706A] line-through dark:text-[#AAA69E]">
                    MRP {formatINR(product.old_price)}
                  </span>
                  <span className="inline-flex items-center rounded-sm bg-[#EFECE6] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E1E1E] dark:bg-[#2A2A2A] dark:text-[#F5F3EF]">
                    {discount}% OFF
                  </span>
                  <span className="text-xs font-semibold text-[#2D6A4F] dark:text-[#6EE7B7]">
                    Save {formatINR(product.old_price - product.new_price)}
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#74706A] dark:text-[#AAA69E]">
              <span>Inclusive of all taxes · Verified server-side at checkout</span>
              <span className="font-mono text-[11px] uppercase tracking-wider tabular-nums">
                SKU CM-{product.id}
              </span>
            </div>
          </div>

          {/* Description */}
          {product.description && (
            <div className="flex flex-col gap-2">
              <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
                Description
              </h2>
              <p className="text-sm leading-relaxed text-[#74706A] sm:text-[15px] dark:text-[#AAA69E]">
                {product.description}
              </p>
            </div>
          )}

          {/* Tags */}
          {Array.isArray(product.tags) && product.tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <Tag className="h-3.5 w-3.5 text-[#74706A] dark:text-[#AAA69E]" />
              {product.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-full border border-[#E6E3DC] bg-white px-3 py-1 text-xs font-medium text-[#1E1E1E] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]"
                >
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* Quantity Stepper & Actions */}
          <div className="flex flex-col gap-4 border-t border-[#E6E3DC] pt-6 dark:border-[#383838]">
            <div className="flex items-center justify-between gap-4">
              <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1E1E1E] dark:text-[#F5F3EF]">
                Quantity
              </span>
              <div className="inline-flex items-center rounded-lg border border-[#E6E3DC] bg-white dark:border-[#383838] dark:bg-[#222222]">
                <button
                  type="button"
                  disabled={isOutOfStock || quantity <= 1}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="flex h-10 w-10 items-center justify-center text-[#1E1E1E] transition-colors hover:text-[#C9A227] disabled:cursor-not-allowed disabled:opacity-30 dark:text-[#F5F3EF] dark:hover:text-[#D4B13E]"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="min-w-10 text-center text-sm font-semibold text-[#1E1E1E] tabular-nums dark:text-[#F5F3EF]">
                  {quantity}
                </span>
                <button
                  type="button"
                  disabled={isOutOfStock || quantity >= maxQty}
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                  aria-label="Increase quantity"
                  className="flex h-10 w-10 items-center justify-center text-[#1E1E1E] transition-colors hover:text-[#C9A227] disabled:cursor-not-allowed disabled:opacity-30 dark:text-[#F5F3EF] dark:hover:text-[#D4B13E]"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <button
                type="button"
                disabled={isOutOfStock || adding}
                onClick={handleAdd}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#1E1E1E] px-6 py-3.5 text-sm font-semibold tracking-wide text-[#F8F7F4] transition-opacity duration-150 hover:opacity-90 disabled:cursor-not-allowed disabled:bg-[#EFECE6] disabled:text-[#74706A] dark:bg-[#F5F3EF] dark:text-[#171717] dark:disabled:bg-[#2A2A2A] dark:disabled:text-[#AAA69E]"
              >
                {added ? (
                  <>
                    <Check className="h-4 w-4 text-[#C9A227]" />
                    Added to Cart
                  </>
                ) : isOutOfStock ? (
                  'Out of Stock'
                ) : adding ? (
                  'Adding…'
                ) : (
                  <>
                    <ShoppingBag className="h-4 w-4" />
                    Add to Cart
                  </>
                )}
              </button>

              <WishlistHeartButton productId={product.id} variant="detail" />

              <Link
                href="/cart"
                className="inline-flex items-center justify-center rounded-lg border border-[#E6E3DC] bg-white px-6 py-3.5 text-sm font-semibold tracking-wide text-[#1E1E1E] transition-colors hover:border-[#1E1E1E] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:border-[#C9A227]"
              >
                Go to Cart
              </Link>
            </div>

            {error && (
              <p className="rounded-lg border border-[#B42318]/25 bg-[#B42318]/5 px-3.5 py-2.5 text-xs font-medium text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]">
                {error}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
