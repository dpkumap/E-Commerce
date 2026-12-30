import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Sparkles } from 'lucide-react';
import { NewsletterSection } from '@/components/NewsletterSection';
import { ProductCard } from '@/components/ProductCard';
import { fetchNewCollections, fetchPopularInMen } from '@/lib/api';

// Skip static prerender fetches so CI `next build` passes even when backend-nest is offline.
export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [popularRes, newRes] = await Promise.all([
    fetchPopularInMen(),
    fetchNewCollections(),
  ]);

  return (
    <div>
      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#F0F0F0] via-white to-[#FFF8D6]">
        <div className="mx-auto grid max-w-7xl items-center gap-10 px-4 py-14 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-20">
          <div className="space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full bg-[#333333] px-4 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#FFD700]">
              <Sparkles className="h-3.5 w-3.5" />
              New Arrivals · AI-Powered Store
            </span>

            <h1 className="text-4xl font-extrabold leading-tight tracking-tight text-[#333333] sm:text-5xl lg:text-6xl">
              New Collections
              <br />
              <span className="text-[#c9a400]">For Everyone</span>
            </h1>

            <p className="max-w-lg text-base text-neutral-600">
              Discover curated styles for Men, Women &amp; Kids priced in INR
              (₹). Search in plain English or chat with our AI Stylist to find
              in-stock picks instantly.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <a
                href="#latest-collections"
                className="inline-flex items-center gap-2 rounded-full bg-[#FFD700] px-7 py-3.5 text-sm font-bold text-[#333333] shadow-sm transition hover:bg-[#333333] hover:text-[#FFD700]"
              >
                Latest Collections
                <ArrowRight className="h-4 w-4" />
              </a>
              <Link
                href="/search"
                className="inline-flex items-center gap-2 rounded-full border border-[#333333] bg-white px-7 py-3.5 text-sm font-semibold text-[#333333] transition hover:bg-[#333333] hover:text-white"
              >
                <Sparkles className="h-4 w-4" />
                Try AI Search
              </Link>
            </div>
          </div>

          <div className="relative mx-auto aspect-[4/5] w-full max-w-md overflow-hidden rounded-[2rem] border border-neutral-200 bg-neutral-100 shadow-2xl">
            <Image
              src="/images/hero_img55.jpg"
              alt="CrownMode featured collection"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 450px"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      {/* Popular in Men */}
      <section className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8">
        <div className="mb-8 flex items-end justify-between gap-4 border-b border-neutral-200 pb-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#333333] sm:text-3xl">
              Popular in Men
            </h2>
            <p className="mt-1 text-sm text-neutral-500">
              Top picks from our men&apos;s lineup
            </p>
          </div>
          <Link
            href="/mens"
            className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#333333] hover:text-[#c9a400]"
          >
            View all
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {popularRes.unavailable ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900">
            Store catalog is currently unreachable. Start <code>backend-nest</code>{' '}
            and refresh to view live products.
          </div>
        ) : popularRes.data.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">
            No men&apos;s products available right now.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {popularRes.data.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* Exclusive Offers Banner */}
      <section className="mx-auto mt-16 max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center overflow-hidden rounded-3xl bg-[#333333] text-white md:grid-cols-2">
          <div className="space-y-4 p-8 sm:p-12">
            <span className="inline-block rounded-full bg-[#FFD700]/20 px-3 py-1 text-xs font-semibold text-[#FFD700]">
              Exclusive Deals
            </span>
            <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
              Exclusive Offers For You
            </h2>
            <p className="text-sm text-neutral-300">
              Only on CrownMode bestsellers — check out our AI search to filter
              instantly by budget in ₹ and live stock availability.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/womens"
                className="rounded-full bg-[#FFD700] px-6 py-3 text-sm font-bold text-[#333333] transition hover:bg-[#e6c200]"
              >
                Shop Women
              </Link>
              <Link
                href="/kids"
                className="rounded-full border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:border-white"
              >
                Shop Kids
              </Link>
            </div>
          </div>

          <div className="relative h-64 w-full md:h-full md:min-h-[320px]">
            <Image
              src="/images/exclusive_image2.jpg"
              alt="Exclusive offers"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover"
            />
          </div>
        </div>
      </section>

      {/* New Collections */}
      <section
        id="latest-collections"
        className="mx-auto max-w-7xl px-4 pt-16 sm:px-6 lg:px-8"
      >
        <div className="mb-8 flex items-end justify-between gap-4 border-b border-neutral-200 pb-4">
          <div>
            <h2 className="text-2xl font-extrabold tracking-tight text-[#333333] sm:text-3xl">
              New Collections
            </h2>
            <p className="mt-1 text-sm text-neutral-500">
              Freshly added available products
            </p>
          </div>
          <Link
            href="/search"
            className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-[#333333] hover:text-[#c9a400]"
          >
            Explore with AI
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {newRes.unavailable ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-sm text-amber-900">
            Could not load new collections while the backend API is offline.
          </div>
        ) : newRes.data.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 bg-white p-8 text-center text-sm text-neutral-500">
            No new collections found yet.
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4 sm:gap-6 md:grid-cols-3 lg:grid-cols-4">
            {newRes.data.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      <NewsletterSection />
    </div>
  );
}
