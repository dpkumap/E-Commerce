'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';
import { formatINR } from '@/lib/format';
import { streamChat } from '@/lib/sse';
import type {
  ChatHistoryTurn,
  ChatSourceSummary,
  ProductCategory,
} from '@/lib/types';
import { StockBadge } from './StockBadge';

interface UiMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  sources?: ChatSourceSummary[];
  cached?: boolean;
  error?: string;
  isGreeting?: boolean;
}

const STATIC_GREETING: UiMessage = {
  id: 'greeting',
  role: 'model',
  text: 'Hi! I’m the CrownMode AI shopping assistant. Ask me for outfits by style, category, or budget in ₹ — for example, “bomber jackets for men under 1500”.',
  isGreeting: true,
};

function makeId(): string {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

export function AiChatDrawer() {
  const { token } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<UiMessage[]>([STATIC_GREETING]);
  const [input, setInput] = useState('');
  const [category, setCategory] = useState<ProductCategory | ''>('');
  const [maxPrice, setMaxPrice] = useState('');
  const [streaming, setStreaming] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, open]);

  useEffect(() => {
    const handleOpen = () => setOpen(true);
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('crownmode:open-ai-stylist', handleOpen);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('crownmode:open-ai-stylist', handleOpen);
      window.removeEventListener('keydown', handleKeyDown);
      abortRef.current?.abort();
    };
  }, []);

  const handleStop = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
  };

  const handleClear = () => {
    handleStop();
    setMessages([STATIC_GREETING]);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || streaming) return;

    // Exclude static UI greeting and error-only placeholders from history sent to backend.
    const history: ChatHistoryTurn[] = messages
      .filter((m) => !m.isGreeting && !m.error && m.text.trim().length > 0)
      .slice(-6)
      .map((m) => ({
        role: m.role,
        text: m.text.slice(0, 1000),
      }));

    const userMsg: UiMessage = {
      id: makeId(),
      role: 'user',
      text: trimmed,
    };
    const assistantId = makeId();
    const placeholderMsg: UiMessage = {
      id: assistantId,
      role: 'model',
      text: '',
    };

    setMessages((prev) => [...prev, userMsg, placeholderMsg]);
    setInput('');
    setStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    const parsedMaxPrice = maxPrice.trim() ? Number(maxPrice) : undefined;

    try {
      await streamChat(
        {
          message: trimmed,
          history,
          category: category || undefined,
          maxPrice:
            parsedMaxPrice !== undefined &&
            Number.isFinite(parsedMaxPrice) &&
            parsedMaxPrice >= 0
              ? parsedMaxPrice
              : undefined,
          token,
          signal: controller.signal,
        },
        {
          onSources: (sources) => {
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, sources } : m)),
            );
          },
          onDelta: (text) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, text: m.text + text } : m,
              ),
            );
          },
          onDone: (done) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, cached: done.cached } : m,
              ),
            );
          },
          onErrorEvent: (message) => {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, error: message } : m,
              ),
            );
          },
        },
      );
    } catch (error) {
      if (controller.signal.aborted) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && !m.text
              ? { ...m, text: '(Stopped)' }
              : m,
          ),
        );
      } else if (error instanceof ApiError) {
        const displayMsg =
          error.status === 429 && error.retryAfterSec
            ? `Rate limit reached. Please retry in ${error.retryAfterSec} seconds.`
            : error.message;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, error: displayMsg } : m,
          ),
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  error:
                    'Could not reach the AI assistant. Please check that the API is running and try again.',
                }
              : m,
          ),
        );
      }
    } finally {
      abortRef.current = null;
      setStreaming(false);
    }
  };

  return (
    <>
      {/* Floating launcher */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open AI shopping assistant"
          className="group fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full border border-[#C9A227] bg-[#1E1E1E] px-5 py-3 text-xs font-semibold uppercase tracking-[0.1em] text-[#F5F3EF] transition-colors duration-150 hover:bg-[#C9A227] hover:text-[#1E1E1E] print:hidden lg:hidden dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:bg-[#C9A227] dark:hover:text-[#1E1E1E]"
        >
          <Sparkles className="h-4 w-4 text-[#C9A227] transition-colors group-hover:text-[#1E1E1E]" />
          AI Stylist
        </button>
      )}

      {/* Backdrop + Right Slide-Over Drawer */}
      {open && (
        <>
          <div
            onClick={() => setOpen(false)}
            aria-hidden="true"
            className="fixed inset-0 z-40 bg-[#171717]/55 transition-opacity"
          />

          <aside
            role="dialog"
            aria-modal="true"
            aria-label="CrownMode AI Shopping Assistant"
            className="fixed inset-y-0 right-0 z-50 flex h-dvh w-full max-w-full flex-col border-l border-[#E6E3DC] bg-[#F8F7F4] sm:w-[440px] dark:border-[#383838] dark:bg-[#171717]"
          >
            {/* Compact Editorial Drawer Header + Quick Filters */}
            <div className="flex flex-col gap-3 border-b border-[#E6E3DC] bg-white px-5 py-4 dark:border-[#383838] dark:bg-[#222222]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#171717] text-[#C9A227] dark:bg-[#2A2A2A] dark:text-[#D4B13E]">
                    <Sparkles className="h-4 w-4" />
                  </span>
                  <div>
                    <h2 className="font-display text-lg font-semibold leading-tight text-[#1E1E1E] dark:text-[#F5F3EF]">
                      AI Stylist
                    </h2>
                    <p className="text-[11px] font-medium tracking-wide text-[#74706A] dark:text-[#AAA69E]">
                      Curated INR (₹) outfit matching
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleClear}
                    title="Clear conversation"
                    aria-label="Clear conversation"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E6E3DC] bg-[#F8F7F4] text-[#74706A] transition-colors hover:border-[#C9A227] hover:text-[#1E1E1E] dark:border-[#383838] dark:bg-[#171717] dark:text-[#AAA69E] dark:hover:border-[#D4B13E] dark:hover:text-[#F5F3EF]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label="Close AI assistant"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#E6E3DC] bg-[#F8F7F4] text-[#1E1E1E] transition-colors hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {/* Quick Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(['men', 'women', 'kid'] as const).map((cat) => {
                  const active = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategory(active ? '' : cat)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold tracking-wide transition-colors ${
                        active
                          ? 'border-[#C9A227] bg-[#171717] text-[#F5F3EF] dark:bg-[#C9A227] dark:text-[#1E1E1E]'
                          : 'border-[#E6E3DC] bg-[#F8F7F4] text-[#1E1E1E] hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]'
                      }`}
                    >
                      {cat === 'kid' ? 'Kids' : cat === 'men' ? 'Men' : 'Women'}
                    </button>
                  );
                })}
                {['1500', '2000', '3000'].map((budget) => {
                  const active = maxPrice === budget;
                  return (
                    <button
                      key={budget}
                      type="button"
                      onClick={() => setMaxPrice(active ? '' : budget)}
                      className={`rounded-full border px-3 py-1 text-[11px] font-semibold tabular-nums transition-colors ${
                        active
                          ? 'border-[#C9A227] bg-[#171717] text-[#F5F3EF] dark:bg-[#C9A227] dark:text-[#1E1E1E]'
                          : 'border-[#E6E3DC] bg-[#F8F7F4] text-[#1E1E1E] hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]'
                      }`}
                    >
                      Under {formatINR(Number(budget))}
                    </button>
                  );
                })}
              </div>

              {/* Exact Category & Custom Max Price Controls */}
              <div className="flex items-center gap-2">
                <select
                  value={category}
                  onChange={(e) =>
                    setCategory(e.target.value as ProductCategory | '')
                  }
                  aria-label="Filter category"
                  className="rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-2.5 py-1.5 text-xs font-medium text-[#1E1E1E] outline-none transition-colors focus:border-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:focus:border-[#D4B13E]"
                >
                  <option value="">All Categories</option>
                  <option value="men">Men</option>
                  <option value="women">Women</option>
                  <option value="kid">Kids</option>
                </select>
                <input
                  type="number"
                  min={0}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  placeholder="Max price ₹"
                  aria-label="Maximum price in INR"
                  className="w-32 rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-2.5 py-1.5 text-xs text-[#1E1E1E] placeholder:text-[#74706A] tabular-nums outline-none transition-colors focus:border-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:placeholder:text-[#AAA69E] dark:focus:border-[#D4B13E]"
                />
              </div>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col gap-2.5 ${
                      isUser ? 'items-end' : 'items-start'
                    }`}
                  >
                    {msg.error ? (
                      <div className="max-w-[92%] rounded-xl border border-[#B42318]/30 bg-[#B42318]/5 px-4 py-3 text-xs font-medium leading-relaxed text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]">
                        {msg.error}
                      </div>
                    ) : (
                      <div
                        className={`max-w-[90%] whitespace-pre-wrap rounded-xl px-4 py-3 text-sm leading-relaxed ${
                          isUser
                            ? 'bg-[#1E1E1E] text-[#F8F7F4] dark:bg-[#F5F3EF] dark:text-[#171717]'
                            : 'border border-[#E6E3DC] bg-white text-[#1E1E1E] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]'
                        }`}
                      >
                        {msg.text || (
                          <span className="inline-flex items-center gap-2 text-xs text-[#74706A] dark:text-[#AAA69E]">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-[#C9A227]" />
                            Searching catalog…
                          </span>
                        )}
                        {msg.cached && (
                          <span className="mt-1.5 block font-mono text-[10px] uppercase tracking-wider text-[#74706A] dark:text-[#AAA69E]">
                            Instant cached answer
                          </span>
                        )}
                      </div>
                    )}

                    {/* Render product cards ONLY when sources has matches */}
                    {!isUser && msg.sources && msg.sources.length > 0 && (
                      <div className="flex w-full flex-col gap-2">
                        {msg.sources.map((src) => (
                          <Link
                            key={src.id}
                            href={`/product/${src.id}`}
                            onClick={() => setOpen(false)}
                            className="flex items-center gap-3 rounded-lg border border-[#E6E3DC] bg-white p-2.5 transition-colors hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:hover:border-[#D4B13E]"
                          >
                            <div className="relative h-20 w-16 shrink-0 overflow-hidden rounded-sm bg-[#EFECE6] dark:bg-[#2A2A2A]">
                              <Image
                                src={src.image}
                                alt={src.name}
                                fill
                                sizes="64px"
                                className="object-cover object-top"
                              />
                            </div>
                            <div className="flex min-w-0 flex-1 flex-col gap-1">
                              <div className="flex items-start justify-between gap-2">
                                <p className="line-clamp-2 text-xs font-semibold leading-snug text-[#1E1E1E] dark:text-[#F5F3EF]">
                                  {src.name}
                                </p>
                                <StockBadge
                                  stock={src.stock}
                                  className="shrink-0 text-[10px]"
                                />
                              </div>
                              <p className="text-xs font-semibold text-[#1E1E1E] tabular-nums dark:text-[#F5F3EF]">
                                {formatINR(src.new_price)}
                              </p>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>

            {/* Stop-Generating Pill & Composer */}
            <div className="flex flex-col gap-2.5 border-t border-[#E6E3DC] bg-white px-4 py-3.5 dark:border-[#383838] dark:bg-[#222222]">
              {streaming && (
                <div className="flex justify-center">
                  <button
                    type="button"
                    onClick={handleStop}
                    aria-label="Stop generating"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E3DC] bg-[#F8F7F4] px-3.5 py-1.5 text-[11px] font-semibold tracking-wide text-[#1E1E1E] transition-colors hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]"
                  >
                    <Square className="h-3 w-3 fill-[#C9A227] text-[#C9A227]" />
                    Stop Generating
                  </button>
                </div>
              )}

              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  maxLength={500}
                  disabled={streaming}
                  placeholder="Ask for outfits, categories, or ₹ budget…"
                  aria-label="Chat message"
                  className="flex-1 rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#1E1E1E] placeholder:text-[#74706A] outline-none transition-colors focus:border-[#C9A227] focus:ring-1 focus:ring-[#C9A227] disabled:opacity-60 dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:placeholder:text-[#AAA69E] dark:focus:border-[#D4B13E]"
                />
                {streaming ? (
                  <button
                    type="button"
                    onClick={handleStop}
                    aria-label="Stop generating"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#B42318]/40 bg-[#B42318] text-white transition-opacity hover:opacity-90"
                  >
                    <Square className="h-4 w-4 fill-current" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    aria-label="Send message"
                    className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#1E1E1E] text-[#F8F7F4] transition-opacity hover:opacity-90 disabled:opacity-35 dark:bg-[#F5F3EF] dark:text-[#171717]"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                )}
              </form>
            </div>
          </aside>
        </>
      )}
    </>
  );
}
