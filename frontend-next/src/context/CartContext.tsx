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
  addCartItem,
  fetchCart,
  removeCartItem,
  syncCartItems,
} from '@/lib/api';
import { buildCartKey, parseCartKey } from '@/lib/cart-key';
import { useAuth } from './AuthContext';

const GUEST_CART_KEY = 'crownmode_guest_cart';

function readGuestCart(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(GUEST_CART_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed !== 'object' || parsed === null) return {};
    const clean: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      const qty = Number(v);
      const parsedKey = parseCartKey(k);
      if (parsedKey && Number.isInteger(qty) && qty > 0) {
        const canonical = buildCartKey(parsedKey.productId, parsedKey.size);
        clean[canonical] = (clean[canonical] ?? 0) + qty;
      }
    }
    return clean;
  } catch {
    return {};
  }
}

function writeGuestCart(cart: Record<string, number>): void {
  if (typeof window === 'undefined') return;
  if (Object.keys(cart).length === 0) {
    window.localStorage.removeItem(GUEST_CART_KEY);
  } else {
    window.localStorage.setItem(GUEST_CART_KEY, JSON.stringify(cart));
  }
}

interface CartContextValue {
  cartItems: Record<string, number>;
  totalItems: number;
  loading: boolean;
  syncNotice: string | null;
  dismissSyncNotice: () => void;
  refreshCart: () => Promise<void>;
  addToCart: (
    productId: number,
    quantity?: number,
    size?: string,
  ) => Promise<void>;
  decrementItem: (cartKeyOrId: string | number, size?: string) => Promise<void>;
  removeItem: (cartKeyOrId: string | number, size?: string) => Promise<void>;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

function resolveKey(cartKeyOrId: string | number, size?: string): string {
  if (typeof cartKeyOrId === 'number') {
    return buildCartKey(cartKeyOrId, size);
  }
  const parsed = parseCartKey(cartKeyOrId);
  if (!parsed) {
    throw new Error(`Invalid cart key "${cartKeyOrId}"`);
  }
  return buildCartKey(parsed.productId, parsed.size ?? size);
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { token, loading: authLoading } = useAuth();
  const [cartItems, setCartItems] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const syncedTokenRef = useRef<string | null>(null);

  const refreshCart = useCallback(async () => {
    if (!token) {
      setCartItems(readGuestCart());
      return;
    }
    const res = await fetchCart(token);
    setCartItems(res.cartItems ?? {});
  }, [token]);

  useEffect(() => {
    if (authLoading) return;

    if (!token) {
      syncedTokenRef.current = null;
      setCartItems(readGuestCart());
      setLoading(false);
      return;
    }

    let active = true;
    const syncAndLoad = async () => {
      setLoading(true);
      const guestCart =
        syncedTokenRef.current !== token ? readGuestCart() : {};
      const guestEntries = Object.entries(guestCart);

      if (guestEntries.length > 0) {
        try {
          const synced = await syncCartItems(token, { cartItems: guestCart });
          writeGuestCart({});
          syncedTokenRef.current = token;
          if (active) {
            setCartItems(synced.cartItems ?? {});
            const notices: string[] = [];
            if (synced.skipped && synced.skipped.length > 0) {
              notices.push(
                `unavailable item(s) skipped: ${synced.skipped.join(', ')}`,
              );
            }
            if (synced.clamped && synced.clamped.length > 0) {
              notices.push(
                `quantities adjusted to live stock: ${synced.clamped.join(', ')}`,
              );
            }
            if (notices.length > 0) {
              setSyncNotice(`Synced guest cart (${notices.join('; ')}).`);
            }
          }
          if (active) setLoading(false);
          return;
        } catch {
          // Do not block login if guest cart sync fails transiently.
          syncedTokenRef.current = token;
        }
      } else {
        syncedTokenRef.current = token;
      }

      try {
        const res = await fetchCart(token);
        if (active) {
          setCartItems(res.cartItems ?? {});
        }
      } catch {
        if (active) setCartItems({});
      } finally {
        if (active) setLoading(false);
      }
    };

    void syncAndLoad();

    return () => {
      active = false;
    };
  }, [token, authLoading]);

  const addToCart = useCallback(
    async (productId: number, quantity = 1, size?: string) => {
      if (!token) {
        const key = buildCartKey(productId, size);
        setCartItems((prev) => {
          const next = { ...prev, [key]: (prev[key] ?? 0) + quantity };
          writeGuestCart(next);
          return next;
        });
        return;
      }
      const res = await addCartItem(token, {
        productId,
        quantity,
        ...(size ? { size } : {}),
      });
      setCartItems(res.cartItems ?? {});
    },
    [token],
  );

  const decrementItem = useCallback(
    async (cartKeyOrId: string | number, size?: string) => {
      const key = resolveKey(cartKeyOrId, size);
      if (!token) {
        setCartItems((prev) => {
          const current = prev[key] ?? 0;
          const next = { ...prev };
          if (current <= 1) {
            delete next[key];
          } else {
            next[key] = current - 1;
          }
          writeGuestCart(next);
          return next;
        });
        return;
      }
      const res = await removeCartItem(token, key, true);
      setCartItems(res.cartItems ?? {});
    },
    [token],
  );

  const removeItem = useCallback(
    async (cartKeyOrId: string | number, size?: string) => {
      const key = resolveKey(cartKeyOrId, size);
      if (!token) {
        setCartItems((prev) => {
          const next = { ...prev };
          delete next[key];
          writeGuestCart(next);
          return next;
        });
        return;
      }
      const res = await removeCartItem(token, key, false);
      setCartItems(res.cartItems ?? {});
    },
    [token],
  );

  const totalItems = useMemo(
    () =>
      Object.values(cartItems).reduce(
        (sum, qty) => sum + (Number.isFinite(qty) && qty > 0 ? qty : 0),
        0,
      ),
    [cartItems],
  );

  const dismissSyncNotice = useCallback(() => setSyncNotice(null), []);

  const value = useMemo<CartContextValue>(
    () => ({
      cartItems,
      totalItems,
      loading,
      syncNotice,
      dismissSyncNotice,
      refreshCart,
      addToCart,
      decrementItem,
      removeItem,
    }),
    [
      cartItems,
      totalItems,
      loading,
      syncNotice,
      dismissSyncNotice,
      refreshCart,
      addToCart,
      decrementItem,
      removeItem,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
