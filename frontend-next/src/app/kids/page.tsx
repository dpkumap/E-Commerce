import { CategoryCatalog } from '@/components/CategoryCatalog';
import { safeServerFetch } from '@/lib/api';
import type { Product } from '@/lib/types';

export const dynamic = 'force-dynamic';

// Backend category slug is singular "kid".
export default async function KidsPage() {
  const { data, unavailable } = await safeServerFetch<Product[]>(
    '/api/products?category=kid',
    [],
  );

  return (
    <CategoryCatalog
      eyebrow="CROWNMODE / KIDS"
      title="Kids' Collection"
      subtitle="Durable, comfortable everyday layers designed for kids."
      descriptor="Kids' Apparel & Layers"
      initialProducts={data}
      unavailable={unavailable}
    />
  );
}
