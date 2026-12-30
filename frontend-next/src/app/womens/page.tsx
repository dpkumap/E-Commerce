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
      title="Women's Collection"
      subtitle="Effortless silhouettes and seasonal favorites for women."
      bannerSrc="/images/banner_women.png"
      initialProducts={data}
      unavailable={unavailable}
    />
  );
}
