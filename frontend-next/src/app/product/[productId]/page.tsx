import Link from 'next/link';
import { ProductDetailClient } from '@/components/ProductDetailClient';
import { fetchProductById } from '@/lib/api';

export const dynamic = 'force-dynamic';

export default async function ProductPage({
  params,
}: {
  params: Promise<{ productId: string }>;
}) {
  const { productId } = await params;
  const numericId = Number(productId);

  if (!Number.isInteger(numericId) || numericId <= 0) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center sm:px-6">
        <div className="rounded-xl border border-[#E6E3DC] bg-white px-6 py-12 dark:border-[#383838] dark:bg-[#222222]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
            CrownMode Catalog
          </p>
          <h1 className="mt-3 font-display text-2xl font-semibold text-[#1E1E1E] sm:text-3xl dark:text-[#F5F3EF]">
            Invalid product ID
          </h1>
          <p className="mt-2 text-sm text-[#74706A] dark:text-[#AAA69E]">
            Please return to the storefront and select a valid product.
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-lg bg-[#1E1E1E] px-6 py-3 text-sm font-semibold tracking-wide text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
          >
            Back to Shop
          </Link>
        </div>
      </div>
    );
  }

  const { data: product, unavailable } = await fetchProductById(numericId);

  if (!product) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center sm:px-6">
        <div className="rounded-xl border border-[#E6E3DC] bg-white px-6 py-12 dark:border-[#383838] dark:bg-[#222222]">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
            CrownMode Catalog
          </p>
          <h1 className="mt-3 font-display text-2xl font-semibold text-[#1E1E1E] sm:text-3xl dark:text-[#F5F3EF]">
            {unavailable ? 'Product temporarily unavailable' : 'Product not found'}
          </h1>
          <p className="mt-2 text-sm text-[#74706A] dark:text-[#AAA69E]">
            {unavailable
              ? 'Could not reach the CrownMode API right now. Please try again shortly.'
              : 'This product may have been removed or is no longer listed.'}
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex rounded-lg bg-[#1E1E1E] px-6 py-3 text-sm font-semibold tracking-wide text-[#F8F7F4] transition-opacity hover:opacity-90 dark:bg-[#F5F3EF] dark:text-[#171717]"
          >
            Back to Shop
          </Link>
        </div>
      </div>
    );
  }

  return <ProductDetailClient product={product} />;
}
