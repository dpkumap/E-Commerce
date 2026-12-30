'use client';

import { useRouter } from 'next/navigation';
import { ArrowRight, Sparkles } from 'lucide-react';
import { useState, type FormEvent } from 'react';

const SAMPLE_PROMPTS = [
  'Casual shirts under ₹2,000 for men',
  'Bomber jackets for men under ₹1,500',
];

export function HomeAiSearchBand() {
  const router = useRouter();
  const [query, setQuery] = useState('Casual shirts under ₹2,000 for men');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    router.push(
      trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search',
    );
  };

  return (
    <section
      id="ai-shopping"
      className="mt-12 border-y border-[#383838] bg-[#171717] py-16 text-[#F5F3EF] sm:py-20"
    >
      <div className="mx-auto grid max-w-[1440px] items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:gap-12 lg:px-12">
        <div className="flex flex-col gap-5 lg:col-span-6">
          <div className="inline-flex items-center gap-2 self-start rounded-full border border-[#C9A227] bg-[#222222] px-3.5 py-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#C9A227]" aria-hidden="true" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-[#D4B13E]">
              CrownMode AI Stylist
            </span>
          </div>

          <h2 className="font-display text-3xl font-semibold leading-tight tracking-tight text-[#F5F3EF] sm:text-5xl">
            Describe the Look. We&apos;ll Curate the Edit.
          </h2>

          <p className="max-w-lg text-sm leading-relaxed text-[#AAA69E] sm:text-base">
            Ask in plain language for style, category, or budget in INR (₹). Our
            AI search finds verified in-stock pieces across Men, Women, and Kids
            in seconds.
          </p>

          <div className="flex flex-wrap gap-2 pt-1">
            {SAMPLE_PROMPTS.map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => setQuery(prompt)}
                className="rounded-full border border-[#383838] bg-[#222222] px-3.5 py-2 text-xs text-[#F5F3EF] transition-colors duration-150 hover:border-[#C9A227]"
              >
                {prompt}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-5 rounded-xl border border-[#383838] bg-[#222222] p-6 sm:p-8 lg:col-span-6"
        >
          <label
            htmlFor="home-ai-search-input"
            className="text-xs font-semibold uppercase tracking-[0.08em] text-[#D4B13E]"
          >
            AI Natural Language Search
          </label>

          <div className="relative flex items-center">
            <Sparkles
              className="absolute left-4 h-4 w-4 text-[#C9A227]"
              aria-hidden="true"
            />
            <input
              id="home-ai-search-input"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Casual shirts under ₹2,000 for men"
              className="w-full rounded-lg border border-[#383838] bg-[#171717] py-4 pl-11 pr-4 text-sm text-[#F5F3EF] outline-none placeholder:text-[#AAA69E] focus:border-[#C9A227] sm:text-base"
            />
          </div>

          <div className="flex flex-col items-stretch justify-between gap-4 sm:flex-row sm:items-center">
            <span className="text-xs text-[#AAA69E]">
              Live semantic matching &amp; INR (₹) price pre-filtering
            </span>
            <button
              type="submit"
              className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg bg-[#C9A227] px-6 py-3 text-sm font-semibold text-[#1E1E1E] transition-opacity duration-150 hover:opacity-90"
            >
              <span>Discover Your Style</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
