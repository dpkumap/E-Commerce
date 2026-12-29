import { CategoryCatalog } from '@/components/CategoryCatalog';
import { safeServerFetch } from '@/lib/api';
import type { Product } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function MensPage() {
  const { data, unavailable } = await safeServerFetch<Product[]>(
    '/api/products?category=men',
    [],
  );

  return (
    <CategoryCatalog
      title="Men's Collection"
      subtitle="Outerwear, essentials, and everyday fits for men."
      bannerSrc="/images/banner_mens.png"
      initialProducts={data}
      unavailable={unavailable}
    />
  );
}
