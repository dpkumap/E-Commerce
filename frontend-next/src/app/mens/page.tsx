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
      eyebrow="CROWNMODE / MEN"
      title="Men's Collection"
      subtitle="Outerwear, essentials, and everyday tailored silhouettes for men."
      descriptor="Men's Apparel & Outerwear"
      bannerSrc="/images/category_men.jpg"
      initialProducts={data}
      unavailable={unavailable}
    />
  );
}
