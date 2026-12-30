'use client';

import Image from 'next/image';
import Link from 'next/link';
import { CheckCircle2, Heart, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { StockBadge } from '@/components/StockBadge';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { fetchProductById } from '@/lib/api';
import {
  formatINR,
  getCategoryLabel,
  getDiscountPercent,
} from '@/lib/format';
import type { ProductVariant, WishlistProduct } from '@/lib/types';

export function WishlistSection() {
  const { addToCart } = useCart();
  const {
    items,
    loading,
    error: wishlistError,
    refreshWishlist,
    removeWishlistItem,
  } = useWishlist();
  const [busyId, setBusyId] = useState<number | null>(null);
  const [sizePickerId, setSizePickerId] = useState<number | null>(null);
  const [sizeOptions, setSizeOptions] = useState<ProductVariant[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    void refreshWishlist();
  }, [refreshWishlist]);

  const finishMove = async (item: WishlistProduct, size?: string) => {
    setBusyId(item.id);
    setNotice(null);
    setLocalError(null);
    try {
      await addToCart(item.id, 1, size);
      await removeWishlistItem(item.id);
      setSizePickerId(null);
      setSizeOptions([]);
      setNotice(
        `Moved "${item.name}"${size ? ` (Size ${size})` : ''} to your shopping bag.`,
      );
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : 'Could not move item to your shopping bag.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleMoveToCart = async (item: WishlistProduct) => {
    if (!item.available || item.stock <= 0 || busyId === item.id) return;
    setBusyId(item.id);
    setNotice(null);
    setLocalError(null);

    try {
      const live = await fetchProductById(item.id);
      const variants = live.data?.variants ?? [];
      if (variants.length > 0) {
        const inStock = variants.filter((v) => v.stock > 0);
        if (inStock.length === 0) {
          setLocalError(`"${item.name}" is currently out of stock in all sizes.`);
          return;
        }
        setSizePickerId(item.id);
        setSizeOptions(inStock);
        return;
      }
      await finishMove(item);
    } catch (err) {
      setLocalError(
        err instanceof Error
          ? err.message
          : 'Could not check available sizes right now.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRemove = async (item: WishlistProduct) => {
    if (busyId === item.id) return;
    setBusyId(item.id);
    setNotice(null);
    setLocalError(null);
    try {
      await removeWishlistItem(item.id);
      if (sizePickerId === item.id) {
        setSizePickerId(null);
        setSizeOptions([]);
      }
    } catch {
      // Error surfaced by WishlistContext
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6E3DC] pb-4 dark:border-[#383838]">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
            Saved Edits &bull;{' '}
            <span className="font-mono tabular-nums">{items.length}/50</span>
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
            Wishlist
          </h2>
        </div>

        <Link
          href="/search"
          className="text-xs font-semibold underline underline-offset-4 transition-colors hover:text-[#C9A227] dark:hover:text-[#D4B13E]"
        >
          Discover more
        </Link>
      </div>

      {(localError || wishlistError) && (
        <div className="rounded-lg border border-[#B42318]/30 bg-[#B42318]/5 px-4 py-3 text-xs font-medium text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]">
          {localError ?? wishlistError}
        </div>
      )}

      {notice && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#2D6A4F]/30 bg-[#2D6A4F]/10 px-4 py-3 text-xs font-medium text-[#2D6A4F] dark:border-[#6EE7B7]/35 dark:bg-[#6EE7B7]/10 dark:text-[#6EE7B7]">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {notice}
          </span>
          <Link
            href="/cart"
            className="font-semibold underline underline-offset-4 hover:opacity-80"
          >
            View Cart
          </Link>
        </div>
      )}

      {loading ? (
        <div className="h-48 animate-pulse rounded-xl border border-[#E6E3DC] bg-[#EFECE6] dark:border-[#383838] dark:bg-[#222222]" />
      ) : items.length === 0 ? (
        <div className="rounded-xl border border-[#E6E3DC] bg-white px-6 py-14 text-center dark:border-[#383838] dark:bg-[#222222]">
          <Heart className="mx-auto h-8 w-8 text-[#74706A] dark:text-[#AAA69E]" />
          <p className="mt-3 font-display text-xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
            Your wishlist is empty
          </p>
          <p className="mt-1 text-xs text-[#74706A] dark:text-[#AAA69E]">
            Tap the heart icon on any piece to save it here for later.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link
              href="/mens"
              className="rounded-lg bg-[#1E1E1E] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
            >
              Shop Men
            </Link>
            <Link
              href="/search"
              className="rounded-lg border border-[#E6E3DC] bg-white px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#1E1E1E] transition-colors hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]"
            >
              AI Search
            </Link>
          </div>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => {
            const discount = getDiscountPercent(item.old_price, item.new_price);
            const isOutOfStock = !item.available || item.stock <= 0;
            const busy = busyId === item.id;
            const pickingSize = sizePickerId === item.id;
            return (
              <article
                key={item.id}
                className="flex min-w-0 flex-col overflow-hidden rounded-xl border border-[#E6E3DC] bg-white dark:border-[#383838] dark:bg-[#222222]"
              >
                <Link
                  href={`/product/${item.id}`}
                  className="relative aspect-[3/4] w-full overflow-hidden bg-[#EFECE6] dark:bg-[#2A2A2A]"
                >
                  <Image
                    src={item.image}
                    alt={item.name}
                    fill
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    className="object-cover object-top transition-transform duration-300 ease-out hover:scale-[1.03]"
                  />
                  {discount > 0 && (
                    <span className="absolute left-3 top-3 rounded-sm border border-[#E6E3DC] bg-white px-2 py-0.5 font-mono text-[10px] font-semibold text-[#1E1E1E] tabular-nums dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]">
                      {discount}% OFF
                    </span>
                  )}
                </Link>

                <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#74706A] dark:text-[#AAA69E]">
                        {getCategoryLabel(item.category)}
                      </span>
                      <StockBadge
                        stock={item.stock}
                        available={item.available}
                      />
                    </div>
                    <Link
                      href={`/product/${item.id}`}
                      className="line-clamp-2 text-sm font-semibold leading-snug text-[#1E1E1E] transition-colors hover:text-[#C9A227] dark:text-[#F5F3EF] dark:hover:text-[#D4B13E]"
                    >
                      {item.name}
                    </Link>
                    <div className="flex flex-wrap items-baseline gap-2 pt-0.5 tabular-nums">
                      <span className="text-sm font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                        {formatINR(item.new_price)}
                      </span>
                      {item.old_price > item.new_price && (
                        <span className="text-xs text-[#74706A] line-through dark:text-[#AAA69E]">
                          MRP {formatINR(item.old_price)}
                        </span>
                      )}
                    </div>
                  </div>

                  {pickingSize ? (
                    <div className="space-y-2 border-t border-[#E6E3DC] pt-3 dark:border-[#383838]">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-[#74706A] dark:text-[#AAA69E]">
                          Select Size
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setSizePickerId(null);
                            setSizeOptions([]);
                          }}
                          aria-label="Cancel size selection"
                          className="text-[#74706A] hover:text-[#1E1E1E] dark:text-[#AAA69E] dark:hover:text-[#F5F3EF]"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {sizeOptions.map((opt) => (
                          <button
                            key={opt.size}
                            type="button"
                            disabled={busy}
                            onClick={() => void finishMove(item, opt.size)}
                            className="min-w-[38px] rounded-md border border-[#E6E3DC] bg-[#F8F7F4] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#1E1E1E] transition-colors hover:border-[#C9A227] hover:bg-[#171717] hover:text-[#F5F3EF] disabled:opacity-50 dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]"
                          >
                            {opt.size}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 border-t border-[#E6E3DC] pt-3 dark:border-[#383838]">
                      <button
                        type="button"
                        disabled={isOutOfStock || busy}
                        onClick={() => void handleMoveToCart(item)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#1E1E1E] px-3 py-2 text-xs font-semibold text-[#F8F7F4] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:bg-[#EFECE6] disabled:text-[#74706A] dark:bg-[#F5F3EF] dark:text-[#171717] dark:disabled:bg-[#2A2A2A] dark:disabled:text-[#AAA69E]"
                      >
                        <ShoppingBag className="h-3.5 w-3.5" />
                        {isOutOfStock
                          ? 'Out of Stock'
                          : busy
                            ? 'Checking…'
                            : 'Move to Cart'}
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRemove(item)}
                        aria-label={`Remove ${item.name} from wishlist`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#E6E3DC] text-[#74706A] transition-colors hover:border-[#B42318] hover:text-[#B42318] disabled:opacity-40 dark:border-[#383838] dark:text-[#AAA69E] dark:hover:border-[#F87171] dark:hover:text-[#F87171]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
