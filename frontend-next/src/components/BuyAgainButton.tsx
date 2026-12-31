'use client';

import { RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { useCart } from '@/context/CartContext';
import { fetchProductById } from '@/lib/api';
import type { OrderItemSnapshot } from '@/lib/types';

export interface BuyAgainResult {
  orderId: string;
  message: string;
  tone: 'success' | 'warning' | 'error';
  addedCount: number;
}

export function BuyAgainButton({
  orderId,
  items,
  onResult,
  className = '',
}: {
  orderId: string;
  items: OrderItemSnapshot[];
  onResult: (result: BuyAgainResult) => void;
  className?: string;
}) {
  const { addToCart } = useCart();
  const [busy, setBusy] = useState(false);

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy || items.length === 0) return;

    setBusy(true);
    try {
      const checks = await Promise.all(
        items.map(async (item) => {
          const res = await fetchProductById(item.productId);
          return { item, product: res.data };
        }),
      );

      let addedCount = 0;
      const skippedNotes: string[] = [];
      let reducedCount = 0;
      let failedCount = 0;

      for (const { item, product } of checks) {
        if (!product || !product.available) {
          skippedNotes.push(
            `${item.name}${item.size ? ` — Size ${item.size}` : ''} is unavailable`,
          );
          continue;
        }

        const hasVariants =
          Array.isArray(product.variants) && product.variants.length > 0;
        let liveStock = product.stock ?? 0;
        let sizeToAdd: string | undefined;

        if (hasVariants) {
          if (!item.size) {
            skippedNotes.push(`${item.name} now requires selecting a size`);
            continue;
          }
          const matched = product.variants?.find((v) => v.size === item.size);
          if (!matched || matched.stock <= 0) {
            skippedNotes.push(
              `${item.name} — Size ${item.size} is out of stock`,
            );
            continue;
          }
          liveStock = matched.stock;
          sizeToAdd = matched.size;
        } else if (item.size) {
          // Product switched back to single stock after past order.
          sizeToAdd = undefined;
        }

        if (liveStock <= 0) {
          skippedNotes.push(`${item.name} is out of stock`);
          continue;
        }

        const qtyToAdd = Math.min(item.quantity, liveStock);
        if (qtyToAdd < item.quantity) {
          reducedCount += 1;
        }
        try {
          await addToCart(item.productId, qtyToAdd, sizeToAdd);
          addedCount += 1;
        } catch {
          failedCount += 1;
        }
      }

      const parts: string[] = [];
      if (addedCount > 0) {
        parts.push(
          `Added ${addedCount} ${addedCount === 1 ? 'item' : 'items'} to your cart`,
        );
      }
      if (reducedCount > 0) {
        parts.push(
          `${reducedCount} ${reducedCount === 1 ? 'quantity' : 'quantities'} reduced to match current stock`,
        );
      }
      if (skippedNotes.length > 0) {
        parts.push(`Skipped ${skippedNotes.join('; ')}`);
      }
      if (failedCount > 0) {
        parts.push(
          `${failedCount} ${failedCount === 1 ? 'item' : 'items'} failed to add`,
        );
      }

      const message =
        parts.length > 0 ? `${parts.join('. ')}.` : 'No items could be added.';

      const tone: BuyAgainResult['tone'] =
        addedCount === 0
          ? 'error'
          : skippedNotes.length > 0 || reducedCount > 0 || failedCount > 0
            ? 'warning'
            : 'success';

      onResult({ orderId, message, tone, addedCount });
    } catch (err) {
      onResult({
        orderId,
        message:
          err instanceof Error
            ? err.message
            : 'Could not check live stock right now. Please try again.',
        tone: 'error',
        addedCount: 0,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      disabled={busy || items.length === 0}
      onClick={handleClick}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-3.5 py-2 text-xs font-semibold tracking-wide text-[#1E1E1E] transition-colors hover:border-[#C9A227] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E] ${className}`}
    >
      <RotateCcw
        className={`h-3.5 w-3.5 ${busy ? 'animate-spin' : 'text-[#C9A227]'}`}
        aria-hidden="true"
      />
      <span>{busy ? 'Checking stock…' : 'Buy Again'}</span>
    </button>
  );
}
