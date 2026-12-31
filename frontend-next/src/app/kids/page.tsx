import { CategoryCatalog } from '@/components/CategoryCatalog';
import { safeServerFetchCatalog } from '@/lib/api';
import { CATALOG_PAGE_SIZE } from '@/lib/catalog-config';

export const dynamic = 'force-dynamic';

// Backend category slug is singular "kid".
export default async function KidsPage() {
  const { data, unavailable } = await safeServerFetchCatalog({
    category: 'kid',
    available: true,
    sort: 'newest',
    page: 1,
    limit: CATALOG_PAGE_SIZE,
  });

  return (
    <CategoryCatalog
      category="kid"
      eyebrow="CROWNMODE / KIDS"
      title="Kids' Collection"
      subtitle="Durable, comfortable everyday layers designed for kids."
      descriptor="Kids' Apparel & Layers"
      bannerSrc="/images/category_kids.jpg"
      initialPage={data}
      unavailable={unavailable}
    />
  );
}
