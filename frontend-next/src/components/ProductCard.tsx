import Image from 'next/image';
import Link from 'next/link';
import { getProductGallery } from '@/lib/api';
import {
  formatINR,
  getCategoryLabel,
  getDiscountPercent,
} from '@/lib/format';
import type { Product } from '@/lib/types';
import { StockBadge } from './StockBadge';
import { WishlistHeartButton } from './WishlistHeartButton';

export function ProductCard({
  product,
  showScore = false,
}: {
  product: Product;
  showScore?: boolean;
}) {
  const discount = getDiscountPercent(product.old_price, product.new_price);
  const gallery = getProductGallery(product);
  const secondaryImage = gallery.length >= 2 ? gallery[1] : null;

  return (
    <Link
      href={`/product/${product.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-xl border border-[#E6E3DC] bg-white transition-colors duration-200 hover:border-[#1E1E1E] dark:border-[#383838] dark:bg-[#222222] dark:hover:border-[#C9A227]"
    >
      <div className="relative aspect-[3/4] w-full overflow-hidden bg-[#EFECE6] dark:bg-[#2A2A2A]">
        <Image
          src={gallery[0] ?? product.image}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover object-top transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
        {secondaryImage && (
          <Image
            src={secondaryImage}
            alt=""
            aria-hidden="true"
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="product-card-peek pointer-events-none object-cover object-top"
          />
        )}
        <WishlistHeartButton productId={product.id} variant="card" />
        {discount > 0 && (
          <span className="absolute left-3 top-3 inline-flex items-center rounded-sm border border-[#E6E3DC] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-[#1E1E1E] tabular-nums dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]">
            {discount}% OFF
          </span>
        )}
        {showScore && typeof product.score === 'number' && (
          <span className="absolute bottom-3 left-3 rounded-sm border border-[#E6E3DC] bg-white/95 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E1E1E] tabular-nums dark:border-[#383838] dark:bg-[#222222]/95 dark:text-[#D4B13E]">
            {Math.round(product.score * 100)}% Match
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col justify-between gap-2.5 p-4">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#74706A] dark:text-[#AAA69E]">
              {getCategoryLabel(product.category)}
            </span>
            <StockBadge stock={product.stock} available={product.available} />
          </div>

          <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-[#1E1E1E] sm:text-[15px] dark:text-[#F5F3EF]">
            {product.name}
          </h3>
        </div>

        <div className="flex flex-wrap items-baseline gap-2 pt-1 tabular-nums">
          <span className="text-base font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
            {formatINR(product.new_price)}
          </span>
          {product.old_price > product.new_price && (
            <span className="text-xs text-[#74706A] line-through dark:text-[#AAA69E]">
              MRP {formatINR(product.old_price)}
            </span>
          )}
        </div>

        {Array.isArray(product.variants) &&
          product.variants.some((v) => v.stock > 0) && (() => {
            const sizes = product.variants
              .filter((v) => v.stock > 0)
              .map((v) => v.size);
            const shown = sizes.slice(0, 5);
            const extra = sizes.length - shown.length;
            return (
              <p className="truncate font-mono text-[10px] font-medium tracking-wide text-[#74706A] dark:text-[#AAA69E]">
                {shown.join(' · ')}
                {extra > 0 ? ` +${extra}` : ''}
              </p>
            );
          })()}
      </div>
    </Link>
  );
}
