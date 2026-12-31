import { CategoryCatalog } from '@/components/CategoryCatalog';
import { safeServerFetchCatalog } from '@/lib/api';
import { CATALOG_PAGE_SIZE } from '@/lib/catalog-config';

export const dynamic = 'force-dynamic';

export default async function WomensPage() {
  const { data, unavailable } = await safeServerFetchCatalog({
    category: 'women',
    available: true,
    sort: 'newest',
    page: 1,
    limit: CATALOG_PAGE_SIZE,
  });

  return (
    <CategoryCatalog
      category="women"
      eyebrow="CROWNMODE / WOMEN"
      title="Women's Collection"
      subtitle="Effortless silhouettes and seasonal favorites crafted for women."
      descriptor="Women's Apparel & Seasonal Edits"
      bannerSrc="/images/category_women.jpg"
      initialPage={data}
      unavailable={unavailable}
    />
  );
}
