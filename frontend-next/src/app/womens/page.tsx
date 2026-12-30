import { CategoryCatalog } from '@/components/CategoryCatalog';
import { safeServerFetch } from '@/lib/api';
import type { Product } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function WomensPage() {
  const { data, unavailable } = await safeServerFetch<Product[]>(
    '/api/products?category=women',
    [],
  );

  return (
    <CategoryCatalog
      eyebrow="CROWNMODE / WOMEN"
      title="Women's Collection"
      subtitle="Effortless silhouettes and seasonal favorites crafted for women."
      descriptor="Women's Apparel & Seasonal Edits"
      bannerSrc="/images/category_women.jpg"
      initialProducts={data}
      unavailable={unavailable}
    />
  );
}
