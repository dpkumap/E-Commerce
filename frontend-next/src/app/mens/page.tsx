import { CategoryCatalog } from '@/components/CategoryCatalog';
import { safeServerFetchCatalog } from '@/lib/api';
import { CATALOG_PAGE_SIZE } from '@/lib/catalog-config';

export const dynamic = 'force-dynamic';

export default async function MensPage() {
  const { data, unavailable } = await safeServerFetchCatalog({
    category: 'men',
    available: true,
    sort: 'newest',
    page: 1,
    limit: CATALOG_PAGE_SIZE,
  });

  return (
    <CategoryCatalog
      category="men"
      eyebrow="CROWNMODE / MEN"
      title="Men's Collection"
      subtitle="Outerwear, essentials, and everyday tailored silhouettes for men."
      descriptor="Men's Apparel & Outerwear"
      bannerSrc="/images/category_men.jpg"
      initialPage={data}
      unavailable={unavailable}
    />
  );
}
