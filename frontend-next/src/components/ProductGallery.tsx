'use client';

import Image from 'next/image';
import {
  ChevronLeft,
  ChevronRight,
  ImageOff,
  Maximize2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';

function isEditableElement(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === 'INPUT' ||
    tag === 'TEXTAREA' ||
    tag === 'SELECT' ||
    target.isContentEditable
  );
}

export function ProductGallery({
  images,
  alt,
  discount = 0,
}: {
  images: string[];
  alt: string;
  discount?: number;
}) {
  const safeImages = images.length > 0 ? images : [];
  const hasMultiple = safeImages.length > 1;

  const [activeIndex, setActiveIndex] = useState(0);
  const [failedUrls, setFailedUrls] = useState<Set<string>>(() => new Set());
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [zoomed, setZoomed] = useState(false);

  const mobileStripRef = useRef<HTMLDivElement | null>(null);
  const triggerBtnRef = useRef<HTMLButtonElement | null>(null);
  const lightboxCloseBtnRef = useRef<HTMLButtonElement | null>(null);
  const scrollRafRef = useRef<number | null>(null);

  // Scroll the mobile strip ONLY for explicit button/dot/keyboard actions (never mid-swipe).
  const scrollMobileTo = useCallback((idx: number) => {
    const strip = mobileStripRef.current;
    if (!strip || strip.clientWidth === 0) return;
    strip.scrollTo({ left: idx * strip.clientWidth, behavior: 'smooth' });
  }, []);

  const selectIndex = useCallback(
    (idx: number) => {
      setZoomed(false);
      setActiveIndex(idx);
      scrollMobileTo(idx);
    },
    [scrollMobileTo],
  );

  const goPrev = useCallback(() => {
    if (!hasMultiple) return;
    const next = (activeIndex - 1 + safeImages.length) % safeImages.length;
    selectIndex(next);
  }, [hasMultiple, activeIndex, safeImages.length, selectIndex]);

  const goNext = useCallback(() => {
    if (!hasMultiple) return;
    const next = (activeIndex + 1) % safeImages.length;
    selectIndex(next);
  }, [hasMultiple, activeIndex, safeImages.length, selectIndex]);

  const markFailed = useCallback((url: string) => {
    setFailedUrls((prev) => {
      if (prev.has(url)) return prev;
      const next = new Set(prev);
      next.add(url);
      return next;
    });
  }, []);

  const openLightbox = useCallback(() => {
    setZoomed(false);
    setLightboxOpen(true);
  }, []);

  const closeLightbox = useCallback(() => {
    setLightboxOpen(false);
    setZoomed(false);
    // Restore focus cleanly to the main image trigger
    requestAnimationFrame(() => {
      triggerBtnRef.current?.focus();
    });
  }, []);

  // Keyboard navigation (ArrowLeft / ArrowRight / Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isEditableElement(e.target)) return;
      if (lightboxOpen && e.key === 'Escape') {
        e.preventDefault();
        closeLightbox();
        return;
      }
      if (!hasMultiple) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxOpen, hasMultiple, goPrev, goNext, closeLightbox]);

  // Body scroll lock + focus management while lightbox is open
  useEffect(() => {
    if (!lightboxOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    lightboxCloseBtnRef.current?.focus();
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [lightboxOpen]);

  useEffect(() => {
    return () => {
      if (scrollRafRef.current !== null) {
        cancelAnimationFrame(scrollRafRef.current);
      }
    };
  }, []);

  const handleMobileScroll = () => {
    if (scrollRafRef.current !== null) return;
    scrollRafRef.current = requestAnimationFrame(() => {
      scrollRafRef.current = null;
      const strip = mobileStripRef.current;
      if (!strip || strip.clientWidth === 0) return;
      const nextIdx = Math.round(strip.scrollLeft / strip.clientWidth);
      if (nextIdx >= 0 && nextIdx < safeImages.length) {
        setActiveIndex((prev) => (prev === nextIdx ? prev : nextIdx));
      }
    });
  };

  const activeUrl = safeImages[activeIndex] ?? safeImages[0] ?? '';

  const renderFallback = () => (
    <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-[#74706A] dark:text-[#AAA69E]">
      <ImageOff className="h-8 w-8" aria-hidden="true" />
      <span className="text-xs">Image unavailable</span>
    </div>
  );

  return (
    <div className="min-w-0">
      {/* Desktop: Optional vertical thumbnail rail + framed main portrait */}
      <div className="hidden gap-4 lg:flex lg:items-start">
        {hasMultiple && (
          <div
            role="tablist"
            aria-label="Product gallery thumbnails"
            className="flex w-[76px] shrink-0 flex-col gap-3"
          >
            {safeImages.map((url, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`View angle ${idx + 1} of ${safeImages.length}`}
                  onClick={() => selectIndex(idx)}
                  className={`relative aspect-[3/4] w-full overflow-hidden rounded-lg border bg-[#EFECE6] transition-all duration-150 dark:bg-[#2A2A2A] ${
                    active
                      ? 'border-[#C9A227] ring-1 ring-[#C9A227] dark:border-[#D4B13E] dark:ring-[#D4B13E]'
                      : 'border-[#E6E3DC] opacity-75 hover:opacity-100 dark:border-[#383838]'
                  }`}
                >
                  {failedUrls.has(url) ? (
                    <div className="flex h-full w-full items-center justify-center text-[#74706A]">
                      <ImageOff className="h-4 w-4" aria-hidden="true" />
                    </div>
                  ) : (
                    <Image
                      src={url}
                      alt={`${alt} angle ${idx + 1}`}
                      fill
                      sizes="76px"
                      onError={() => markFailed(url)}
                      className="object-cover object-top"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="relative flex-1 overflow-hidden rounded-xl border border-[#E6E3DC] bg-[#EFECE6] aspect-[3/4] max-h-[680px] dark:border-[#383838] dark:bg-[#2A2A2A]">
          <button
            ref={triggerBtnRef}
            type="button"
            onClick={openLightbox}
            aria-label="Open image in fullscreen viewer"
            className="group relative block h-full w-full cursor-zoom-in focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#C9A227]"
          >
            {activeUrl && !failedUrls.has(activeUrl) ? (
              <Image
                src={activeUrl}
                alt={alt}
                fill
                priority={activeIndex === 0}
                sizes="(max-width: 1440px) 50vw, 680px"
                onError={() => markFailed(activeUrl)}
                className="object-cover object-top transition-opacity duration-200 ease-out"
              />
            ) : (
              renderFallback()
            )}

            <span className="absolute bottom-4 right-4 inline-flex items-center gap-1.5 rounded-full border border-[#E6E3DC] bg-white/90 px-3 py-1.5 text-[11px] font-semibold text-[#1E1E1E] opacity-0 transition-opacity duration-150 group-hover:opacity-100 dark:border-[#383838] dark:bg-[#171717]/90 dark:text-[#F5F3EF]">
              <Maximize2 className="h-3.5 w-3.5" />
              Zoom
            </span>
          </button>

          {discount > 0 && (
            <span className="pointer-events-none absolute left-4 top-4 inline-flex items-center rounded-sm border border-[#E6E3DC] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#1E1E1E] tabular-nums dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]">
              {discount}% OFF
            </span>
          )}

          {hasMultiple && (
            <>
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous image"
                className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E6E3DC] bg-white/90 text-[#1E1E1E] transition-colors hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#171717]/85 dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={goNext}
                aria-label="Next image"
                className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E6E3DC] bg-white/90 text-[#1E1E1E] transition-colors hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#171717]/85 dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <span className="pointer-events-none absolute bottom-4 left-4 rounded-sm border border-[#E6E3DC] bg-white/90 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E1E1E] tabular-nums dark:border-[#383838] dark:bg-[#171717]/90 dark:text-[#F5F3EF]">
                {activeIndex + 1} / {safeImages.length}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Mobile / Tablet: Native Swipeable Scroll-Snap Carousel */}
      <div className="lg:hidden">
        <div className="relative overflow-hidden rounded-xl border border-[#E6E3DC] bg-[#EFECE6] dark:border-[#383838] dark:bg-[#2A2A2A]">
          <div
            ref={mobileStripRef}
            onScroll={handleMobileScroll}
            className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {safeImages.map((url, idx) => (
              <button
                key={`${url}-${idx}`}
                type="button"
                onClick={openLightbox}
                aria-label={`Inspect ${alt} image ${idx + 1} fullscreen`}
                className="relative aspect-[3/4] w-full shrink-0 snap-start snap-always"
              >
                {failedUrls.has(url) ? (
                  renderFallback()
                ) : (
                  <Image
                    src={url}
                    alt={`${alt} angle ${idx + 1}`}
                    fill
                    priority={idx === 0}
                    loading={
                      idx === 0
                        ? undefined
                        : Math.abs(idx - activeIndex) <= 1
                          ? 'eager'
                          : 'lazy'
                    }
                    sizes="100vw"
                    onError={() => markFailed(url)}
                    className="object-cover object-top"
                  />
                )}
              </button>
            ))}
          </div>

          {discount > 0 && (
            <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center rounded-sm border border-[#E6E3DC] bg-white px-2.5 py-1 font-mono text-[11px] font-semibold tracking-wider text-[#1E1E1E] tabular-nums dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]">
              {discount}% OFF
            </span>
          )}

          {hasMultiple && (
            <span className="pointer-events-none absolute bottom-3 right-3 rounded-sm border border-[#E6E3DC] bg-white/90 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#1E1E1E] tabular-nums dark:border-[#383838] dark:bg-[#171717]/90 dark:text-[#F5F3EF]">
              {activeIndex + 1} / {safeImages.length}
            </span>
          )}
        </div>

        {hasMultiple && (
          <div className="mt-3 flex items-center justify-center gap-1.5">
            {safeImages.map((url, idx) => {
              const active = idx === activeIndex;
              return (
                <button
                  key={`${url}-dot-${idx}`}
                  type="button"
                  aria-label={`Go to image ${idx + 1}`}
                  aria-current={active ? 'true' : undefined}
                  onClick={() => selectIndex(idx)}
                  className={`h-1.5 rounded-full transition-all duration-150 ${
                    active
                      ? 'w-5 bg-[#C9A227] dark:bg-[#D4B13E]'
                      : 'w-1.5 bg-[#E6E3DC] dark:bg-[#383838]'
                  }`}
                />
              );
            })}
          </div>
        )}
      </div>

      {/* Fullscreen Lightbox Dialog */}
      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${alt} fullscreen gallery`}
          className="fixed inset-0 z-[70] flex flex-col items-center justify-center bg-[#171717]/95 p-4 sm:p-8"
          onClick={closeLightbox}
        >
          {/* Top toolbar */}
          <div
            className="mb-4 flex w-full max-w-5xl items-center justify-between gap-4 text-[#F5F3EF]"
            onClick={(e) => e.stopPropagation()}
          >
            <span className="font-mono text-xs tabular-nums text-[#AAA69E]">
              {hasMultiple ? `${activeIndex + 1} / ${safeImages.length}` : '1 / 1'}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setZoomed((z) => !z)}
                aria-label={zoomed ? 'Zoom out to 1x' : 'Zoom in to 2x'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#383838] bg-[#222222] text-[#F5F3EF] transition-colors hover:border-[#D4B13E]"
              >
                {zoomed ? (
                  <ZoomOut className="h-4 w-4" />
                ) : (
                  <ZoomIn className="h-4 w-4" />
                )}
              </button>
              <button
                ref={lightboxCloseBtnRef}
                type="button"
                onClick={closeLightbox}
                aria-label="Close fullscreen gallery"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#383838] bg-[#222222] text-[#F5F3EF] transition-colors hover:border-[#D4B13E]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Image Stage */}
          <div
            className="relative flex w-full max-w-5xl flex-1 items-center justify-center overflow-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {hasMultiple && (
              <button
                type="button"
                onClick={goPrev}
                aria-label="Previous image"
                className="absolute left-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#383838] bg-[#222222]/90 text-[#F5F3EF] transition-colors hover:border-[#D4B13E] sm:left-4"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <button
              type="button"
              onClick={() => setZoomed((z) => !z)}
              aria-label={zoomed ? 'Reset zoom' : 'Zoom image'}
              className={`relative aspect-[3/4] h-[75vh] max-h-[82vh] max-w-full overflow-hidden rounded-lg bg-[#222222] transition-transform duration-200 ${
                zoomed ? 'scale-150 cursor-zoom-out sm:scale-[2]' : 'cursor-zoom-in'
              }`}
            >
              {activeUrl && !failedUrls.has(activeUrl) ? (
                <Image
                  src={activeUrl}
                  alt={alt}
                  fill
                  sizes="90vw"
                  onError={() => markFailed(activeUrl)}
                  className="object-contain"
                />
              ) : (
                renderFallback()
              )}
            </button>

            {hasMultiple && (
              <button
                type="button"
                onClick={goNext}
                aria-label="Next image"
                className="absolute right-2 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#383838] bg-[#222222]/90 text-[#F5F3EF] transition-colors hover:border-[#D4B13E] sm:right-4"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
