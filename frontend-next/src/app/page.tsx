import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { AiStylistTriggerButton } from '@/components/AiStylistTrigger';
import { HomeAiSearchBand } from '@/components/HomeAiSearchBand';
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
    <div className="bg-[#F8F7F4] text-[#1E1E1E] dark:bg-[#171717] dark:text-[#F5F3EF]">
      {/* B. Editorial Hero Section */}
      <section className="mx-auto max-w-[1440px] px-4 pb-12 pt-5 sm:px-6 sm:pb-16 sm:pt-6 lg:px-12">
        <div className="relative flex min-h-[480px] items-end overflow-hidden rounded-xl border border-[#E6E3DC] bg-[#171717] sm:min-h-[580px] dark:border-[#383838]">
          {/* Right-aligned sandstone courtyard couple photo seamlessly blended into charcoal left */}
          <div className="absolute inset-0 lg:left-auto lg:right-0 lg:w-[60%]">
            <Image
              src="/images/hero_editorial_couple.jpg"
              alt="Modern Indian fashion editorial models in ivory handloom linen silhouettes"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 60vw"
              className="object-cover object-top"
            />
          </div>
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-[#171717]/95 via-[#171717]/55 to-[#171717]/15 lg:bg-gradient-to-r lg:from-[#171717] lg:via-[#171717]/75 lg:via-45% lg:to-transparent"
          />

          <div className="relative z-10 grid w-full items-end gap-6 p-6 sm:p-10 lg:grid-cols-12 lg:p-12">
            <div className="flex flex-col gap-4 lg:col-span-7 lg:gap-5">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D4B13E]">
                AUTUMN / WINTER EDIT &rsquo;26
              </span>
              <h1 className="font-display text-[32px] font-bold leading-[1.12] tracking-tight text-[#F5F3EF] sm:text-5xl lg:text-[68px] lg:leading-[1.06]">
                Modern Indian Silhouettes, Redefined.
              </h1>
              <p className="max-w-xl text-sm leading-relaxed text-[#F5F3EF]/90 sm:text-base">
                Architectural tailoring meets everyday comfort across Men,
                Women, and Kids — priced transparently in INR (₹).
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#new-collections"
                  className="inline-flex items-center justify-center rounded-lg bg-white px-6 py-3 text-sm font-semibold text-[#1E1E1E] transition-opacity duration-150 hover:opacity-90"
                >
                  Shop Collection
                </a>
                <AiStylistTriggerButton
                  label="Try AI Stylist"
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#C9A227] bg-[#171717]/80 px-5 py-3 text-sm font-semibold text-[#F5F3EF] transition-colors duration-150 hover:bg-[#C9A227] hover:text-[#1E1E1E]"
                />
              </div>
            </div>

            <div className="hidden justify-end lg:col-span-5 lg:flex">
              <div className="max-w-xs rounded-lg border border-[#383838] bg-[#171717]/85 px-6 py-5">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.1em] text-[#D4B13E]">
                  Curated Capsule
                </p>
                <p className="text-sm leading-relaxed text-[#F5F3EF]">
                  Live inventory, verified server-side pricing, and instant AI
                  recommendations across our catalog.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* C. New Collections (4-col desktop / 2-col mobile) */}
      <section
        id="new-collections"
        className="mx-auto max-w-[1440px] border-t border-[#E6E3DC] px-4 py-12 sm:px-6 sm:py-16 lg:px-12 dark:border-[#383838]"
      >
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#74706A] dark:text-[#AAA69E]">
              Seasonal Arrivals
            </p>
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#1E1E1E] sm:text-[40px] dark:text-[#F5F3EF]">
              New Collections
            </h2>
          </div>

          <Link
            href="/search"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E3DC] bg-white px-5 py-2.5 text-xs font-semibold tracking-wide text-[#1E1E1E] transition-colors duration-150 hover:border-[#1E1E1E] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:border-[#C9A227]"
          >
            Explore All
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {newRes.unavailable ? (
          <div className="rounded-xl border border-[#C9A227]/40 bg-[#EFECE6] p-6 text-center text-sm text-[#1E1E1E] dark:bg-[#222222] dark:text-[#F5F3EF]">
            Could not load new collections right now. Start{' '}
            <code className="font-mono text-xs">backend-nest</code> and refresh
            to browse live products.
          </div>
        ) : newRes.data.length === 0 ? (
          <div className="rounded-xl border border-[#E6E3DC] bg-white p-10 text-center text-sm text-[#74706A] dark:border-[#383838] dark:bg-[#222222] dark:text-[#AAA69E]">
            No new collections found yet.
          </div>
        ) : (
          <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-6 lg:grid-cols-4">
            {newRes.data.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* D. Popular in Men (Asymmetric Editorial Split) */}
      <section
        id="popular-men"
        className="mx-auto max-w-[1440px] border-t border-[#E6E3DC] px-4 py-12 sm:px-6 sm:py-16 lg:px-12 dark:border-[#383838]"
      >
        <div className="grid items-stretch gap-8 lg:grid-cols-12">
          {/* Left Editorial Portrait */}
          <div className="relative min-h-[320px] overflow-hidden rounded-xl border border-[#E6E3DC] lg:col-span-5 lg:min-h-[520px] dark:border-[#383838]">
            <Image
              src="/images/mens_editorial_portrait.jpg"
              alt="CrownMode menswear editorial edit"
              fill
              sizes="(max-width: 1024px) 100vw, 42vw"
              className="object-cover object-top"
            />
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-t from-[#171717]/90 via-[#171717]/30 to-transparent"
            />
            <div className="absolute inset-x-5 bottom-5 rounded-lg border border-[#383838] bg-[#171717]/90 p-5 sm:inset-x-6 sm:bottom-6">
              <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D4B13E]">
                Menswear Edit
              </span>
              <p className="mt-1 font-display text-2xl font-semibold text-[#F5F3EF]">
                Structured ease from desk to evening.
              </p>
            </div>
          </div>

          {/* Right Heading + Product Cards */}
          <div className="flex flex-col justify-between gap-6 lg:col-span-7">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#74706A] dark:text-[#AAA69E]">
                  Curated For Him
                </p>
                <h2 className="font-display text-3xl font-semibold tracking-tight text-[#1E1E1E] sm:text-[40px] dark:text-[#F5F3EF]">
                  Popular in Men
                </h2>
                <p className="mt-2 max-w-lg text-sm text-[#74706A] dark:text-[#AAA69E]">
                  Crisp layers, everyday staples, and tailored outerwear picked
                  from our live men&apos;s collection.
                </p>
              </div>

              <Link
                href="/mens"
                className="shrink-0 rounded-lg border border-[#E6E3DC] bg-white px-5 py-2.5 text-xs font-semibold tracking-wide text-[#1E1E1E] transition-colors duration-150 hover:border-[#1E1E1E] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:border-[#C9A227]"
              >
                View All
              </Link>
            </div>

            {popularRes.unavailable ? (
              <div className="rounded-xl border border-[#C9A227]/40 bg-[#EFECE6] p-6 text-center text-sm text-[#1E1E1E] dark:bg-[#222222] dark:text-[#F5F3EF]">
                Store catalog is currently unreachable. Start{' '}
                <code className="font-mono text-xs">backend-nest</code> and
                refresh to view live products.
              </div>
            ) : popularRes.data.length === 0 ? (
              <div className="rounded-xl border border-[#E6E3DC] bg-white p-10 text-center text-sm text-[#74706A] dark:border-[#383838] dark:bg-[#222222] dark:text-[#AAA69E]">
                No men&apos;s products available right now.
              </div>
            ) : (
              <div className="grid grid-cols-2 items-stretch gap-3 sm:gap-6">
                {popularRes.data.slice(0, 4).map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* E. Editorial Highlight Strip */}
      <section className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 sm:py-10 lg:px-12">
        <div className="relative flex min-h-[300px] items-center overflow-hidden rounded-xl border border-[#E6E3DC] bg-[#171717] sm:min-h-[340px] dark:border-[#383838]">
          <Image
            src="/images/campaign_highlight_strip.jpg"
            alt="Three models walking in sunlit sandstone courtyard wearing CrownMode linen silhouettes"
            fill
            sizes="(max-width: 1440px) 100vw, 1440px"
            className="object-cover object-[center_22%]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#171717]/55"
          />
          <div className="relative z-10 flex w-full flex-col items-start justify-between gap-6 px-6 py-10 sm:px-12 md:flex-row md:items-center">
            <div className="max-w-xl">
              <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D4B13E]">
                The Collection Archive
              </p>
              <h2 className="font-display text-3xl font-semibold leading-tight text-[#F5F3EF] sm:text-5xl">
                Tailored for Light, Built to Last.
              </h2>
            </div>
            <div className="flex flex-col gap-4 md:items-end">
              <p className="max-w-sm text-sm leading-relaxed text-[#F5F3EF]/90 sm:text-base md:text-right">
                Breathable organic cottons and everyday layers crafted across
                our Women&apos;s and Kids&apos; collections.
              </p>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/womens"
                  className="rounded-lg bg-white px-5 py-2.5 text-sm font-semibold text-[#1E1E1E] transition-opacity hover:opacity-90"
                >
                  Shop Women
                </Link>
                <Link
                  href="/kids"
                  className="rounded-lg border border-[#F5F3EF]/40 bg-[#171717]/40 px-5 py-2.5 text-sm font-semibold text-[#F5F3EF] transition-colors hover:border-[#C9A227] hover:text-[#D4B13E]"
                >
                  Shop Kids
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* F. Full-Width Charcoal AI Shopping Experience */}
      <HomeAiSearchBand />
    </div>
  );
}
