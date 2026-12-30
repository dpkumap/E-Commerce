import Image from 'next/image';
import Link from 'next/link';
import {
  formatINR,
  getCategoryLabel,
  getDiscountPercent,
} from '@/lib/format';
import type { Product } from '@/lib/types';
import { StockBadge } from './StockBadge';

export function ProductCard({
  product,
  showScore = false,
}: {
  product: Product;
  showScore?: boolean;
}) {
  const discount = getDiscountPercent(product.old_price, product.new_price);

  return (
    <Link
      href={`/product/${product.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white transition hover:-translate-y-0.5 hover:border-[#333333]/30 hover:shadow-lg"
    >
      <div className="relative aspect-[4/5] w-full overflow-hidden bg-neutral-100">
        <Image
          src={product.image}
          alt={product.name}
          fill
          sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
          className="object-cover object-top transition duration-300 group-hover:scale-105"
        />
        {discount > 0 && (
          <span className="absolute left-3 top-3 rounded-full bg-[#333333] px-2.5 py-1 text-xs font-semibold text-[#FFD700]">
            {discount}% OFF
          </span>
        )}
        {showScore && typeof product.score === 'number' && (
          <span className="absolute right-3 top-3 rounded-full bg-white/90 px-2 py-0.5 text-[11px] font-semibold text-[#333333] backdrop-blur">
            Match {Math.round(product.score * 100)}%
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500">
            {getCategoryLabel(product.category)}
          </span>
          <StockBadge stock={product.stock} available={product.available} />
        </div>

        <h3 className="line-clamp-2 text-sm font-medium text-[#333333] group-hover:text-black">
          {product.name}
        </h3>

        <div className="mt-auto flex items-baseline gap-2 pt-1">
          <span className="text-base font-bold text-[#333333]">
            {formatINR(product.new_price)}
          </span>
          {product.old_price > product.new_price && (
            <span className="text-xs text-neutral-400 line-through">
              {formatINR(product.old_price)}
            </span>
          )}
        </div>
      </div>
    </Link>
  );
}
