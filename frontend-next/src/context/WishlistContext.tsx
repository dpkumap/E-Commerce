'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  ApiError,
  addToWishlist,
  getWishlist,
  removeFromWishlist,
  syncWishlist,
} from '@/lib/api';
import type { WishlistProduct } from '@/lib/types';
import { useAuth } from './AuthContext';

const GUEST_WISHLIST_KEY = 'crownmode_guest_wishlist';
const MAX_WISHLIST_ITEMS = 50;

function readGuestWishlist(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(GUEST_WISHLIST_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    const clean: number[] = [];
    const seen = new Set<number>();
    for (const item of parsed) {
      const id = Number(item);
      if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
        seen.add(id);
        clean.push(id);
      }
      if (clean.length >= MAX_WISHLIST_ITEMS) break;
    }
    return clean;
  } catch {
    return [];
  }
}

function writeGuestWishlist(ids: number[]): void {
  if (typeof window === 'undefined') return;
  if (ids.length === 0) {
    window.localStorage.removeItem(GUEST_WISHLIST_KEY);
  } else {
    window.localStorage.setItem(GUEST_WISHLIST_KEY, JSON.stringify(ids));
  }
}

interface WishlistContextValue {
  productIds: number[];
  items: WishlistProduct[];
  count: number;
  loading: boolean;
  error: string | null;
  dismissError: () => void;
  isWishlisted: (productId: number) => boolean;
  toggleWishlist: (productId: number) => Promise<void>;
  removeWishlistItem: (productId: number) => Promise<void>;
  refreshWishlist: () => Promise<void>;
}

const WishlistContext = createContext<WishlistContextValue | undefined>(
  undefined,
);

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { token, loading: authLoading } = useAuth();
  const [productIds, setProductIds] = useState<number[]>([]);
  const [items, setItems] = useState<WishlistProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const syncedTokenRef = useRef<string | null>(null);
  const pendingIdsRef = useRef<Set<number>>(new Set());

  const refreshWishlist = useCallback(async () => {
    if (!token) {
      setProductIds(readGuestWishlist());
      setItems([]);
      return;
    }
    const res = await getWishlist(token);
    setProductIds(res.productIds ?? []);
    setItems(res.items ?? []);
  }, [token]);

  useEffect(() => {
    if (authLoading) return;

    if (!token) {
      syncedTokenRef.current = null;
      setProductIds(readGuestWishlist());
      setItems([]);
      setError(null);
      setLoading(false);
      return;
    }

    let active = true;
    const syncAndLoad = async () => {
      setLoading(true);
      setError(null);
      const guestIds =
        syncedTokenRef.current !== token ? readGuestWishlist() : [];

      if (guestIds.length > 0) {
        try {
          const synced = await syncWishlist(token, guestIds);
          writeGuestWishlist([]);
          syncedTokenRef.current = token;
          if (active) {
            setProductIds(synced.productIds ?? []);
            setItems(synced.items ?? []);
            if (synced.skippedCount > 0) {
              setError(
                `Synced your wishlist (${synced.skippedCount} unavailable or over-limit item(s) skipped).`,
              );
            }
          }
          if (active) setLoading(false);
          return;
        } catch {
          // Do not block login or wipe guest wishlist on transient sync failure.
          syncedTokenRef.current = token;
        }
      } else {
        syncedTokenRef.current = token;
      }

      try {
        const res = await getWishlist(token);
        if (active) {
          setProductIds(res.productIds ?? []);
          setItems(res.items ?? []);
        }
      } catch {
        if (active) {
          setProductIds([]);
          setItems([]);
        }
      } finally {
        if (active) setLoading(false);
      }
    };

    void syncAndLoad();

    return () => {
      active = false;
    };
  }, [token, authLoading]);

  const idSet = useMemo(() => new Set(productIds), [productIds]);

  const isWishlisted = useCallback(
    (productId: number) => idSet.has(productId),
    [idSet],
  );

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (pendingIdsRef.current.has(productId)) return;
      setError(null);

      const currentlySaved = idSet.has(productId);

      // Guest localStorage mode
      if (!token) {
        setProductIds((prev) => {
          if (prev.includes(productId)) {
            const next = prev.filter((id) => id !== productId);
            writeGuestWishlist(next);
            return next;
          }
          if (prev.length >= MAX_WISHLIST_ITEMS) {
            setError(`Wishlist limit of ${MAX_WISHLIST_ITEMS} items reached.`);
            return prev;
          }
          const next = [productId, ...prev];
          writeGuestWishlist(next);
          return next;
        });
        return;
      }

      pendingIdsRef.current.add(productId);
      const prevIds = productIds;
      const prevItems = items;

      // Optimistic update
      if (currentlySaved) {
        setProductIds((prev) => prev.filter((id) => id !== productId));
        setItems((prev) => prev.filter((item) => item.id !== productId));
      } else {
        setProductIds((prev) => [productId, ...prev.filter((id) => id !== productId)]);
      }

      try {
        const res = currentlySaved
          ? await removeFromWishlist(token, productId)
          : await addToWishlist(token, productId);
        setProductIds(res.productIds ?? []);
      } catch (err) {
        // Rollback cleanly on error
        setProductIds(prevIds);
        setItems(prevItems);
        setError(
          err instanceof ApiError
            ? err.message
            : 'Could not update wishlist. Please try again.',
        );
      } finally {
        pendingIdsRef.current.delete(productId);
      }
    },
    [token, idSet, productIds, items],
  );

  const removeWishlistItem = useCallback(
    async (productId: number) => {
      if (pendingIdsRef.current.has(productId)) return;
      setError(null);

      if (!token) {
        setProductIds((prev) => {
          const next = prev.filter((id) => id !== productId);
          writeGuestWishlist(next);
          return next;
        });
        return;
      }

      pendingIdsRef.current.add(productId);
      const prevIds = productIds;
      const prevItems = items;
      setProductIds((prev) => prev.filter((id) => id !== productId));
      setItems((prev) => prev.filter((item) => item.id !== productId));

      try {
        const res = await removeFromWishlist(token, productId);
        setProductIds(res.productIds ?? []);
      } catch (err) {
        setProductIds(prevIds);
        setItems(prevItems);
        setError(
          err instanceof ApiError
            ? err.message
            : 'Could not remove item from wishlist.',
        );
        throw err;
      } finally {
        pendingIdsRef.current.delete(productId);
      }
    },
    [token, productIds, items],
  );

  const dismissError = useCallback(() => setError(null), []);

  const value = useMemo<WishlistContextValue>(
    () => ({
      productIds,
      items,
      count: productIds.length,
      loading,
      error,
      dismissError,
      isWishlisted,
      toggleWishlist,
      removeWishlistItem,
      refreshWishlist,
    }),
    [
      productIds,
      items,
      loading,
      error,
      dismissError,
      isWishlisted,
      toggleWishlist,
      removeWishlistItem,
      refreshWishlist,
    ],
  );

  return (
    <WishlistContext.Provider value={value}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist(): WishlistContextValue {
  const ctx = useContext(WishlistContext);
  if (!ctx) {
    throw new Error('useWishlist must be used within WishlistProvider');
  }
  return ctx;
}
