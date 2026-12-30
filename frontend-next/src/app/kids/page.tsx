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
      title="Kids' Collection"
      subtitle="Durable, comfortable everyday layers designed for kids."
      bannerSrc="/images/banner_kids.png"
      initialProducts={data}
      unavailable={unavailable}
    />
  );
}
