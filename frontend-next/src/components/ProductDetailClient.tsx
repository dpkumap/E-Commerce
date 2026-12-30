'use client';

import Link from 'next/link';
import { Check, Minus, Plus, Ruler, ShoppingBag, Tag, X } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '@/context/CartContext';
import { getProductGallery } from '@/lib/api';
import {
  formatINR,
  getCategoryLabel,
  getDiscountPercent,
} from '@/lib/format';
import type { Product } from '@/lib/types';
import { ProductGallery } from './ProductGallery';
import { StockBadge } from './StockBadge';
import { WishlistHeartButton } from './WishlistHeartButton';

const SIZE_GUIDE_ROWS = [
  { size: 'XS', chest: '34–36 in', waist: '28 in' },
  { size: 'S', chest: '36–38 in', waist: '30 in' },
  { size: 'M', chest: '38–40 in', waist: '32 in' },
  { size: 'L', chest: '40–42 in', waist: '34 in' },
  { size: 'XL', chest: '42–44 in', waist: '36 in' },
  { size: 'XXL', chest: '44–46 in', waist: '38 in' },
];

export function ProductDetailClient({ product }: { product: Product }) {
  const { addToCart } = useCart();
  const variants = Array.isArray(product.variants) ? product.variants : [];
  const hasVariants = variants.length > 0;

  const [selectedSize, setSelectedSize] = useState<string>('');
  const [sizeGuideOpen, setSizeGuideOpen] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedVariant = hasVariants
    ? variants.find((v) => v.size === selectedSize)
    : undefined;

  const activeStock = hasVariants
    ? selectedVariant
      ? selectedVariant.stock
      : product.stock
    : product.stock;

  const isOutOfStock =
    !product.available ||
    product.stock <= 0 ||
    (hasVariants && selectedVariant !== undefined && selectedVariant.stock <= 0);
  const maxQty = Math.min(Math.max(activeStock, 1), 20);
  const discount = getDiscountPercent(product.old_price, product.new_price);

  const displaySku = selectedVariant?.sku
    ? selectedVariant.sku
    : selectedSize
      ? `CM-${product.id}-${selectedSize.replace(/[^A-Z0-9]+/g, '-')}`
      : `CM-${product.id}`;

  const categoryHref =
    product.category === 'men'
      ? '/mens'
      : product.category === 'women'
        ? '/womens'
        : '/kids';

  const handleSelectSize = (size: string) => {
    setSelectedSize(size);
    setQuantity(1);
    setError(null);
    setAdded(false);
  };

  const handleAdd = async () => {
    if (adding) return;
    if (hasVariants && !selectedVariant) {
      setError('Please select a size.');
      return;
    }
    if (isOutOfStock) return;
    setAdding(true);
    setError(null);
    setAdded(false);
    try {
      await addToCart(
        product.id,
        quantity,
        hasVariants ? selectedVariant?.size : undefined,
      );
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
        {/* Left: Multi-angle Product Gallery (7 cols on desktop) */}
        <div className="min-w-0 lg:col-span-7">
          <ProductGallery
            images={getProductGallery(product)}
            alt={product.name}
            discount={discount}
          />
        </div>

        {/* Right: Editorial Details & Purchase Controls (5 cols on desktop) */}
        <div className="flex min-w-0 flex-col gap-6 lg:sticky lg:top-28 lg:col-span-5">
          {/* Header, Title & Pricing */}
          <div className="flex flex-col gap-3 border-b border-[#E6E3DC] pb-6 dark:border-[#383838]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
                CrownMode &bull; {getCategoryLabel(product.category)}
              </span>
              {selectedVariant && product.available ? (
                <span
                  className={`inline-flex items-center rounded-sm border border-[#E6E3DC] bg-white px-2.5 py-0.5 text-xs font-semibold tracking-wide dark:border-[#383838] dark:bg-[#222222] ${
                    selectedVariant.stock <= 0
                      ? 'text-[#B42318] dark:text-[#F87171]'
                      : selectedVariant.stock <= 5
                        ? 'text-[#9A6700] dark:text-[#FBBF24]'
                        : 'text-[#2D6A4F] dark:text-[#6EE7B7]'
                  }`}
                >
                  {selectedVariant.stock <= 0
                    ? 'Out of Stock'
                    : selectedVariant.stock <= 5
                      ? `Only ${selectedVariant.stock} left in ${selectedVariant.size}`
                      : `In Stock (${selectedVariant.size})`}
                </span>
              ) : (
                <StockBadge
                  stock={product.stock}
                  available={product.available}
                  className="border border-[#E6E3DC] bg-white px-2.5 py-0.5 dark:border-[#383838] dark:bg-[#222222]"
                />
              )}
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
                SKU {displaySku}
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

          {/* Size Selector (shown only for variant products) */}
          {hasVariants && (
            <div className="flex flex-col gap-3 border-t border-[#E6E3DC] pt-5 dark:border-[#383838]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1E1E1E] dark:text-[#F5F3EF]">
                  Select Size
                  {selectedSize ? (
                    <span className="ml-2 font-mono text-[11px] font-medium text-[#74706A] dark:text-[#AAA69E]">
                      ({selectedSize})
                    </span>
                  ) : null}
                </span>

                <button
                  type="button"
                  onClick={() => setSizeGuideOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#74706A] underline underline-offset-4 transition-colors hover:text-[#C9A227] dark:text-[#AAA69E] dark:hover:text-[#D4B13E]"
                >
                  <Ruler className="h-3.5 w-3.5" aria-hidden="true" />
                  Size Guide
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {variants.map((variant) => {
                  const out = variant.stock <= 0;
                  const active = selectedSize === variant.size;
                  return (
                    <button
                      key={variant.size}
                      type="button"
                      disabled={out}
                      aria-pressed={active}
                      onClick={() => handleSelectSize(variant.size)}
                      className={`min-h-[44px] min-w-[44px] rounded-lg border px-3.5 font-mono text-xs font-semibold tracking-wide tabular-nums transition-colors duration-150 ${
                        out
                          ? 'cursor-not-allowed border-[#E6E3DC] bg-[#EFECE6]/60 text-[#74706A]/60 line-through dark:border-[#383838] dark:bg-[#2A2A2A]/50 dark:text-[#AAA69E]/50'
                          : active
                            ? 'border-[#1E1E1E] bg-[#1E1E1E] text-[#F8F7F4] dark:border-[#F5F3EF] dark:bg-[#F5F3EF] dark:text-[#171717]'
                            : 'border-[#E6E3DC] bg-white text-[#1E1E1E] hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]'
                      }`}
                    >
                      {variant.size}
                    </button>
                  );
                })}
              </div>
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

      {/* Lightweight Size Guide Modal */}
      {sizeGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Size Guide"
          onClick={() => setSizeGuideOpen(false)}
          className="fixed inset-0 z-[70] flex items-center justify-center bg-[#171717]/60 p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-xl border border-[#E6E3DC] bg-white p-6 dark:border-[#383838] dark:bg-[#222222]"
          >
            <div className="flex items-center justify-between border-b border-[#E6E3DC] pb-3 dark:border-[#383838]">
              <h3 className="font-display text-xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                Size Guide
              </h3>
              <button
                type="button"
                aria-label="Close size guide"
                onClick={() => setSizeGuideOpen(false)}
                className="rounded-full p-1.5 text-[#74706A] hover:bg-[#EFECE6] hover:text-[#1E1E1E] dark:text-[#AAA69E] dark:hover:bg-[#2A2A2A] dark:hover:text-[#F5F3EF]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs text-[#74706A] dark:text-[#AAA69E]">
              Approximate standard Indian sizing measurements. Individual
              garment fit may vary slightly.
            </p>
            <table className="mt-4 w-full border-collapse text-left text-xs tabular-nums">
              <thead>
                <tr className="border-y border-[#E6E3DC] bg-[#F8F7F4] text-[10px] uppercase tracking-[0.1em] text-[#74706A] dark:border-[#383838] dark:bg-[#171717] dark:text-[#AAA69E]">
                  <th className="px-3 py-2 font-semibold">Size</th>
                  <th className="px-3 py-2 font-semibold">Chest</th>
                  <th className="px-3 py-2 font-semibold">Waist</th>
                </tr>
              </thead>
              <tbody>
                {SIZE_GUIDE_ROWS.map((r) => (
                  <tr
                    key={r.size}
                    className="border-b border-[#E6E3DC] dark:border-[#383838]"
                  >
                    <td className="px-3 py-2 font-mono font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                      {r.size}
                    </td>
                    <td className="px-3 py-2 text-[#74706A] dark:text-[#AAA69E]">
                      {r.chest}
                    </td>
                    <td className="px-3 py-2 text-[#74706A] dark:text-[#AAA69E]">
                      {r.waist}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
