'use client';

import Image from 'next/image';
import Link from 'next/link';
import {
  Bot,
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
    return () => {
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
          className="fixed bottom-5 right-5 z-50 inline-flex items-center gap-2 rounded-full bg-[#333333] px-5 py-3.5 text-sm font-semibold text-[#FFD700] shadow-xl transition hover:scale-105 hover:bg-black"
        >
          <Sparkles className="h-4 w-4" />
          Ask AI Stylist
        </button>
      )}

      {/* Drawer panel */}
      {open && (
        <aside
          aria-label="CrownMode AI Shopping Assistant"
          className="fixed inset-x-3 bottom-3 top-16 z-50 flex flex-col overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-2xl sm:inset-x-auto sm:bottom-5 sm:right-5 sm:top-auto sm:h-[620px] sm:w-[410px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between bg-[#333333] px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#FFD700] text-[#333333]">
                <Bot className="h-4 w-4" />
              </span>
              <div>
                <h2 className="text-sm font-bold leading-tight">
                  CrownMode AI Assistant
                </h2>
                <p className="text-[11px] text-neutral-300">
                  Live catalog · INR (₹) pricing
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={handleClear}
                title="Clear conversation"
                className="rounded-full p-1.5 text-neutral-300 hover:bg-white/10 hover:text-white"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close AI assistant"
                className="rounded-full p-1.5 text-neutral-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Optional quick filters */}
          <div className="flex items-center gap-2 border-b border-neutral-200 bg-neutral-50 px-3 py-2">
            <select
              value={category}
              onChange={(e) =>
                setCategory(e.target.value as ProductCategory | '')
              }
              aria-label="Filter category"
              className="rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-[#333333] outline-none focus:border-[#333333]"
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
              className="w-28 rounded-lg border border-neutral-300 bg-white px-2.5 py-1.5 text-xs text-[#333333] outline-none focus:border-[#333333]"
            />
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col gap-2 ${
                    isUser ? 'items-end' : 'items-start'
                  }`}
                >
                  {/* Render product cards ONLY when sources has matches */}
                  {!isUser && msg.sources && msg.sources.length > 0 && (
                    <div className="flex w-full gap-2 overflow-x-auto pb-1">
                      {msg.sources.map((src) => (
                        <Link
                          key={src.id}
                          href={`/product/${src.id}`}
                          onClick={() => setOpen(false)}
                          className="flex w-36 shrink-0 flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white transition hover:border-[#333333]"
                        >
                          <div className="relative h-24 w-full bg-neutral-100">
                            <Image
                              src={src.image}
                              alt={src.name}
                              fill
                              sizes="144px"
                              className="object-cover object-top"
                            />
                          </div>
                          <div className="space-y-1 p-2">
                            <p className="line-clamp-2 text-[11px] font-medium text-[#333333]">
                              {src.name}
                            </p>
                            <p className="text-xs font-bold text-[#333333]">
                              {formatINR(src.new_price)}
                            </p>
                            <StockBadge
                              stock={src.stock}
                              className="px-1.5 py-0 text-[10px]"
                            />
                          </div>
                        </Link>
                      ))}
                    </div>
                  )}

                  {msg.error ? (
                    <div className="max-w-[90%] rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
                      {msg.error}
                    </div>
                  ) : (
                    <div
                      className={`max-w-[90%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
                        isUser
                          ? 'bg-[#333333] text-white'
                          : 'bg-neutral-100 text-[#333333]'
                      }`}
                    >
                      {msg.text || (
                        <span className="inline-flex items-center gap-1.5 text-xs text-neutral-500">
                          <span className="h-2 w-2 animate-pulse rounded-full bg-[#c9a400]" />
                          Searching catalog…
                        </span>
                      )}
                      {msg.cached && (
                        <span className="mt-1 block text-[10px] text-neutral-400">
                          Instant cached answer
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            <div ref={endRef} />
          </div>

          {/* Composer */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-neutral-200 bg-white px-3 py-3"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={500}
              disabled={streaming}
              placeholder="Ask about jackets, prices, stock…"
              aria-label="Chat message"
              className="flex-1 rounded-full border border-neutral-300 bg-neutral-50 px-4 py-2 text-sm text-[#333333] outline-none focus:border-[#333333] focus:bg-white disabled:opacity-60"
            />
            {streaming ? (
              <button
                type="button"
                onClick={handleStop}
                aria-label="Stop generating"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-rose-600 text-white transition hover:bg-rose-700"
              >
                <Square className="h-4 w-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim()}
                aria-label="Send message"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[#FFD700] text-[#333333] transition hover:bg-[#e6c200] disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            )}
          </form>
        </aside>
      )}
    </>
  );
}
