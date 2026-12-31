'use client';

import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowUpRight, Search, X } from 'lucide-react';
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { fetchSearchSuggestions } from '@/lib/api';
import { formatINR, getCategoryLabel } from '@/lib/format';
import type {
  SearchSuggestionItem,
  SearchSuggestionProduct,
} from '@/lib/types';

const POPULAR_SEARCHES: SearchSuggestionItem[] = [
  { label: 'Linen shirt for men', query: 'linen shirt for men' },
  { label: 'Pleated dress for women', query: 'pleated dress for women' },
  { label: 'Bandhgala jacket', query: 'bandhgala jacket' },
  { label: 'Kids festive kurta', query: 'kids festive kurta' },
];

type NavTarget =
  | { kind: 'query'; query: string }
  | { kind: 'product'; id: number };

export function NavbarSearch({
  variant = 'navbar',
  initialValue,
  onNavigate,
}: {
  variant?: 'navbar' | 'mobile' | 'page';
  initialValue?: string;
  onNavigate?: () => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const urlQuery = searchParams.get('q') ?? '';
  const [value, setValue] = useState(initialValue ?? urlQuery);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchSuggestionItem[]>([]);
  const [products, setProducts] = useState<SearchSuggestionProduct[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxId = useId();

  useEffect(() => {
    setValue(initialValue ?? urlQuery);
  }, [initialValue, urlQuery]);

  // Close dropdown on click outside.
  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [open]);

  // Debounced zero-AI MongoDB autocomplete.
  useEffect(() => {
    const trimmed = value.trim();
    if (!open || trimmed.length < 2) {
      setSuggestions([]);
      setProducts([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setLoading(true);
      fetchSearchSuggestions(trimmed, controller.signal)
        .then((res) => {
          setSuggestions(res.suggestions);
          setProducts(res.products);
          setActiveIndex(-1);
        })
        .catch(() => {
          if (!controller.signal.aborted) {
            setSuggestions([]);
            setProducts([]);
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value, open]);

  const trimmed = value.trim();
  const displayedSuggestions = useMemo(
    () => (trimmed.length < 2 ? POPULAR_SEARCHES : suggestions),
    [trimmed.length, suggestions],
  );
  const displayedProducts = useMemo(
    () => (trimmed.length < 2 ? [] : products),
    [trimmed.length, products],
  );

  const navTargets = useMemo<NavTarget[]>(() => {
    const list: NavTarget[] = [];
    for (const s of displayedSuggestions) {
      list.push({ kind: 'query', query: s.query });
    }
    for (const p of displayedProducts) {
      list.push({ kind: 'product', id: p.id });
    }
    return list;
  }, [displayedSuggestions, displayedProducts]);

  const goToQuery = (nextQuery: string) => {
    const clean = nextQuery.trim();
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
    if (clean) {
      setValue(clean);
      router.push(`/search?q=${encodeURIComponent(clean)}`);
    } else {
      router.push('/search');
    }
    onNavigate?.();
  };

  const goToProduct = (productId: number) => {
    setOpen(false);
    setActiveIndex(-1);
    inputRef.current?.blur();
    router.push(`/product/${productId}`);
    onNavigate?.();
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (activeIndex >= 0 && navTargets[activeIndex]) {
      const target = navTargets[activeIndex];
      if (target.kind === 'product') goToProduct(target.id);
      else goToQuery(target.query);
      return;
    }
    goToQuery(value);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setOpen(false);
      setActiveIndex(-1);
      inputRef.current?.blur();
      return;
    }
    if (!open || navTargets.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (prev + 1) % navTargets.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        prev <= 0 ? navTargets.length - 1 : prev - 1,
      );
    }
  };

  const showDropdown =
    open &&
    (displayedSuggestions.length > 0 ||
      displayedProducts.length > 0 ||
      (trimmed.length >= 2 && !loading));

  const inputSizeClass =
    variant === 'navbar'
      ? 'h-10 rounded-full border-[#E6E3DC] bg-white pl-10 pr-8 text-xs'
      : 'h-11 rounded-lg border-[#E6E3DC] bg-white pl-10 pr-9 text-sm';

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={handleSubmit} role="search" className="relative w-full">
        <Search
          className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#74706A] dark:text-[#AAA69E]"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          value={value}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setValue(e.target.value);
            if (!open) setOpen(true);
          }}
          onKeyDown={handleKeyDown}
          placeholder="Search shirts, dresses, kurtas…"
          aria-label="Search CrownMode catalog"
          role="combobox"
          aria-controls={listboxId}
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          className={`w-full border text-[#1E1E1E] outline-none transition-colors placeholder:text-[#74706A] focus:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:placeholder:text-[#AAA69E] dark:focus:border-[#C9A227] ${inputSizeClass}`}
        />
        {value && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setValue('');
              setSuggestions([]);
              setProducts([]);
              setActiveIndex(-1);
              inputRef.current?.focus();
            }}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-1 text-[#74706A] hover:text-[#1E1E1E] dark:text-[#AAA69E] dark:hover:text-[#F5F3EF]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </form>

      {showDropdown && (
        <div
          id={listboxId}
          role="listbox"
          className={`absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-xl border border-[#E6E3DC] bg-white shadow-lg dark:border-[#383838] dark:bg-[#222222] ${
            variant === 'navbar' ? 'min-w-[300px] sm:min-w-[340px]' : ''
          }`}
        >
          {displayedSuggestions.length > 0 && (
            <div className="py-1.5">
              <p className="px-3.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#74706A] dark:text-[#AAA69E]">
                {trimmed.length < 2 ? 'Popular Searches' : 'Suggestions'}
              </p>
              {displayedSuggestions.map((item, idx) => {
                const isActive = activeIndex === idx;
                return (
                  <button
                    key={`${item.query}-${idx}`}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => goToQuery(item.query)}
                    className={`flex w-full items-center justify-between gap-2 px-3.5 py-2 text-left text-xs font-medium transition-colors sm:text-[13px] ${
                      isActive
                        ? 'bg-[#EFECE6] text-[#1E1E1E] dark:bg-[#2A2A2A] dark:text-[#F5F3EF]'
                        : 'text-[#1E1E1E] hover:bg-[#EFECE6]/70 dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]/70'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Search
                        className="h-3.5 w-3.5 shrink-0 text-[#74706A] dark:text-[#AAA69E]"
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 shrink-0 text-[#74706A] dark:text-[#AAA69E]"
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          )}

          {displayedProducts.length > 0 && (
            <div className="border-t border-[#E6E3DC] py-1.5 dark:border-[#383838]">
              <p className="px-3.5 pb-1 pt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#74706A] dark:text-[#AAA69E]">
                Products
              </p>
              {displayedProducts.map((product, idx) => {
                const globalIdx = displayedSuggestions.length + idx;
                const isActive = activeIndex === globalIdx;
                return (
                  <button
                    key={product.id}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(globalIdx)}
                    onClick={() => goToProduct(product.id)}
                    className={`flex w-full items-center gap-3 px-3.5 py-2 text-left transition-colors ${
                      isActive
                        ? 'bg-[#EFECE6] dark:bg-[#2A2A2A]'
                        : 'hover:bg-[#EFECE6]/70 dark:hover:bg-[#2A2A2A]/70'
                    }`}
                  >
                    <div className="relative h-11 w-9 shrink-0 overflow-hidden rounded bg-[#EFECE6] dark:bg-[#2A2A2A]">
                      <Image
                        src={product.image}
                        alt={product.name}
                        fill
                        sizes="36px"
                        className="object-cover object-top"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                        {product.name}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#74706A] tabular-nums dark:text-[#AAA69E]">
                        {getCategoryLabel(product.category)} ·{' '}
                        {formatINR(product.new_price)}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {trimmed.length >= 2 &&
            !loading &&
            displayedSuggestions.length === 0 &&
            displayedProducts.length === 0 && (
              <button
                type="button"
                onClick={() => goToQuery(trimmed)}
                className="flex w-full items-center justify-between gap-2 px-3.5 py-3 text-left text-xs text-[#74706A] hover:bg-[#EFECE6]/70 dark:text-[#AAA69E] dark:hover:bg-[#2A2A2A]"
              >
                <span>
                  Search all styles for &ldquo;{trimmed}&rdquo;
                </span>
                <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
              </button>
            )}
        </div>
      )}
    </div>
  );
}
