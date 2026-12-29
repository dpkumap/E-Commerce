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
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#333333]">Invalid product ID</h1>
        <p className="mt-2 text-sm text-neutral-500">
          Please return to the storefront and select a valid product.
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-full bg-[#333333] px-6 py-2.5 text-sm font-semibold text-[#FFD700]"
        >
          Back to Shop
        </Link>
      </div>
    );
  }

  const { data: product, unavailable } = await fetchProductById(numericId);

  if (!product) {
    return (
      <div className="mx-auto max-w-xl px-4 py-20 text-center">
        <h1 className="text-2xl font-bold text-[#333333]">
          {unavailable ? 'Product temporarily unavailable' : 'Product not found'}
        </h1>
        <p className="mt-2 text-sm text-neutral-500">
          {unavailable
            ? 'Could not reach the CrownMode API right now. Please try again shortly.'
            : 'This product may have been removed or is no longer listed.'}
        </p>
        <Link
          href="/"
          className="mt-6 inline-flex rounded-full bg-[#333333] px-6 py-2.5 text-sm font-semibold text-[#FFD700]"
        >
          Back to Shop
        </Link>
      </div>
    );
  }

  return <ProductDetailClient product={product} />;
}
