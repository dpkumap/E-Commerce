'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  Shield,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
  BuyAgainButton,
  type BuyAgainResult,
} from '@/components/BuyAgainButton';
import { OrderStatusBadge } from '@/components/OrderStatusBadge';
import { useAuth } from '@/context/AuthContext';
import { useWishlist } from '@/context/WishlistContext';
import { ApiError, fetchMyOrders } from '@/lib/api';
import { formatDateTime, formatINR } from '@/lib/format';
import type { Order } from '@/lib/types';
import { AccountAvatar } from './AccountAvatar';
import { AddressesSection } from './AddressesSection';
import { ProfileSection } from './ProfileSection';
import { SecuritySection } from './SecuritySection';
import { WishlistSection } from './WishlistSection';

type AccountTab = 'overview' | 'orders' | 'wishlist' | 'addresses' | 'security';

const VALID_TABS: AccountTab[] = [
  'overview',
  'orders',
  'wishlist',
  'addresses',
  'security',
];

const TAB_ITEMS: Array<{
  id: AccountTab;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', icon: Package },
  { id: 'wishlist', label: 'Wishlist', icon: Heart },
  { id: 'addresses', label: 'Addresses', icon: MapPin },
  { id: 'security', label: 'Security', icon: Shield },
];

function formatMemberSince(iso?: string): string {
  if (!iso) return 'CrownMode Member';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'CrownMode Member';
  return `Member since ${new Intl.DateTimeFormat('en-IN', {
    month: 'short',
    year: 'numeric',
  }).format(date)}`;
}

export function AccountDashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    user,
    token,
    loading: authLoading,
    logout,
    refreshUser,
    updateToken,
  } = useAuth();

  const rawTab = searchParams.get('tab');
  const activeTab: AccountTab = VALID_TABS.includes(rawTab as AccountTab)
    ? (rawTab as AccountTab)
    : 'overview';

  const [orders, setOrders] = useState<Order[]>([]);
  const [totalOrders, setTotalOrders] = useState<number>(0);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState<string | null>(null);
  const [buyAgainResult, setBuyAgainResult] = useState<BuyAgainResult | null>(
    null,
  );
  const { count: wishlistCount } = useWishlist();

  useEffect(() => {
    if (!authLoading && !user) {
      router.replace('/login?next=/account');
    }
  }, [authLoading, user, router]);

  useEffect(() => {
    if (authLoading || !token) {
      if (!authLoading) setLoadingOrders(false);
      return;
    }

    let active = true;
    setLoadingOrders(true);
    setOrdersError(null);
    fetchMyOrders(token, 1, 20)
      .then((res) => {
        if (!active) return;
        setOrders(res.orders);
        setTotalOrders(res.total ?? res.orders.length);
      })
      .catch((err) => {
        if (!active) return;
        setOrdersError(
          err instanceof ApiError ? err.message : 'Could not load orders.',
        );
      })
      .finally(() => {
        if (active) setLoadingOrders(false);
      });

    return () => {
      active = false;
    };
  }, [token, authLoading]);

  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'pending').length,
    [orders],
  );

  const addresses = user?.addresses ?? [];
  const recentOrders = orders.slice(0, 3);

  const setTab = (tab: AccountTab) => {
    router.replace(tab === 'overview' ? '/account' : `/account?tab=${tab}`, {
      scroll: false,
    });
  };

  if (authLoading || (!user && !authLoading)) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-12">
        <div className="h-72 animate-pulse rounded-xl border border-[#E6E3DC] bg-[#EFECE6] dark:border-[#383838] dark:bg-[#222222]" />
      </div>
    );
  }

  if (!user || !token) {
    return null;
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-12 lg:py-12">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E3DC] pb-6 dark:border-[#383838]">
        <div className="flex min-w-0 items-center gap-4">
          <AccountAvatar name={user.name} avatar={user.avatar} size="lg" />
          <div className="min-w-0">
            <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
              My Account &bull; {formatMemberSince(user.createdAt)}
            </span>
            <h1 className="truncate font-display text-2xl font-semibold tracking-tight text-[#1E1E1E] sm:text-4xl dark:text-[#F5F3EF]">
              Welcome, {user.name}
            </h1>
            <p className="truncate text-xs text-[#74706A] dark:text-[#AAA69E]">
              {user.email}
            </p>
          </div>
        </div>
      </div>

      {/* Mobile Scrollable Pill Tabs */}
      <nav
        aria-label="Account sections"
        className="mt-5 flex gap-2 overflow-x-auto pb-2 lg:hidden"
      >
        {TAB_ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold tracking-wide transition-colors ${
                active
                  ? 'border-[#C9A227] bg-[#171717] text-[#F5F3EF] dark:bg-[#C9A227] dark:text-[#1E1E1E]'
                  : 'border-[#E6E3DC] bg-white text-[#1E1E1E] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => {
            logout();
            router.push('/login');
          }}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#B42318]/40 bg-white px-4 py-2 text-xs font-semibold text-[#B42318] dark:border-[#F87171]/40 dark:bg-[#222222] dark:text-[#FCA5A5]"
        >
          <LogOut className="h-3.5 w-3.5" />
          Logout
        </button>
      </nav>

      {/* Desktop 2-Column Account Shell */}
      <div className="mt-6 grid gap-8 lg:mt-8 lg:grid-cols-12 lg:items-start">
        {/* Left Sidebar (Desktop) */}
        <aside className="hidden min-w-0 rounded-xl border border-[#E6E3DC] bg-white p-3 lg:sticky lg:top-28 lg:col-span-3 lg:block dark:border-[#383838] dark:bg-[#222222]">
          <nav aria-label="Account navigation" className="flex flex-col gap-1">
            {TAB_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setTab(id)}
                  className={`flex items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-semibold tracking-wide transition-colors ${
                    active
                      ? 'bg-[#171717] text-[#F5F3EF] dark:bg-[#C9A227] dark:text-[#1E1E1E]'
                      : 'text-[#74706A] hover:bg-[#EFECE6] hover:text-[#1E1E1E] dark:text-[#AAA69E] dark:hover:bg-[#2A2A2A] dark:hover:text-[#F5F3EF]'
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 ${active ? 'text-[#C9A227] dark:text-[#1E1E1E]' : ''}`}
                  />
                  {label}
                </button>
              );
            })}

            <div className="my-2 border-t border-[#E6E3DC] dark:border-[#383838]" />

            <button
              type="button"
              onClick={() => {
                logout();
                router.push('/login');
              }}
              className="flex items-center gap-3 rounded-lg px-4 py-3 text-left text-sm font-semibold text-[#B42318] transition-colors hover:bg-[#B42318]/5 dark:text-[#FCA5A5] dark:hover:bg-[#F87171]/10"
            >
              <LogOut className="h-4 w-4" />
              Logout
            </button>
          </nav>
        </aside>

        {/* Right Panel */}
        <div className="min-w-0 space-y-6 lg:col-span-9">
          {activeTab === 'overview' && (
            <>
              {/* Summary Cards */}
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                <div className="rounded-xl border border-[#E6E3DC] bg-white p-5 dark:border-[#383838] dark:bg-[#222222]">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
                    Total Orders
                  </p>
                  <p className="mt-2 font-display text-3xl font-semibold text-[#1E1E1E] tabular-nums dark:text-[#F5F3EF]">
                    {loadingOrders ? '—' : totalOrders}
                  </p>
                </div>

                <div className="rounded-xl border border-[#E6E3DC] bg-white p-5 dark:border-[#383838] dark:bg-[#222222]">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
                    Pending Orders
                  </p>
                  <p className="mt-2 font-display text-3xl font-semibold text-[#9A6700] tabular-nums dark:text-[#FCD34D]">
                    {loadingOrders ? '—' : pendingOrdersCount}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setTab('wishlist')}
                  className="rounded-xl border border-[#E6E3DC] bg-white p-5 text-left transition-colors hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:hover:border-[#D4B13E]"
                >
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
                    Wishlist
                  </p>
                  <p className="mt-2 font-display text-3xl font-semibold text-[#1E1E1E] tabular-nums dark:text-[#F5F3EF]">
                    {wishlistCount}
                  </p>
                </button>

                <div className="rounded-xl border border-[#E6E3DC] bg-white p-5 dark:border-[#383838] dark:bg-[#222222]">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
                    Saved Addresses
                  </p>
                  <p className="mt-2 font-display text-3xl font-semibold text-[#1E1E1E] tabular-nums dark:text-[#F5F3EF]">
                    {addresses.length}
                  </p>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex flex-wrap gap-3">
                <a
                  href="#profile-details"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E3DC] bg-white px-4 py-2 text-xs font-semibold tracking-wide text-[#1E1E1E] transition-colors hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]"
                >
                  Edit Profile
                </a>
                <button
                  type="button"
                  onClick={() => setTab('addresses')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6E3DC] bg-white px-4 py-2 text-xs font-semibold tracking-wide text-[#1E1E1E] transition-colors hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]"
                >
                  Manage Addresses
                </button>
              </div>

              {/* Recent Orders Preview */}
              <section className="min-w-0 rounded-xl border border-[#E6E3DC] bg-white p-5 sm:p-7 dark:border-[#383838] dark:bg-[#222222]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E3DC] pb-4 dark:border-[#383838]">
                  <h2 className="font-display text-xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                    Recent Orders
                  </h2>
                  <button
                    type="button"
                    onClick={() => setTab('orders')}
                    className="inline-flex items-center gap-1 text-xs font-semibold tracking-wide text-[#1E1E1E] hover:text-[#C9A227] dark:text-[#F5F3EF] dark:hover:text-[#D4B13E]"
                  >
                    View all
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {buyAgainResult && (
                  <div
                    className={`mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-xs font-medium ${
                      buyAgainResult.tone === 'success'
                        ? 'border-[#2D6A4F]/30 bg-[#2D6A4F]/10 text-[#2D6A4F] dark:border-[#6EE7B7]/35 dark:bg-[#6EE7B7]/10 dark:text-[#6EE7B7]'
                        : buyAgainResult.tone === 'warning'
                          ? 'border-[#9A6700]/30 bg-[#9A6700]/10 text-[#9A6700] dark:border-[#FBBF24]/35 dark:bg-[#FBBF24]/10 dark:text-[#FCD34D]'
                          : 'border-[#B42318]/30 bg-[#B42318]/5 text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]'
                    }`}
                  >
                    <span>{buyAgainResult.message}</span>
                    {buyAgainResult.addedCount > 0 && (
                      <Link
                        href="/cart"
                        className="font-semibold underline underline-offset-4"
                      >
                        View Cart
                      </Link>
                    )}
                  </div>
                )}

                {loadingOrders ? (
                  <div className="mt-4 h-24 animate-pulse rounded-lg bg-[#EFECE6] dark:bg-[#2A2A2A]" />
                ) : ordersError ? (
                  <p className="mt-4 text-xs text-[#B42318] dark:text-[#FCA5A5]">
                    {ordersError}
                  </p>
                ) : recentOrders.length === 0 ? (
                  <p className="mt-4 text-sm text-[#74706A] dark:text-[#AAA69E]">
                    No orders yet. Explore the collection to place your first
                    order.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-[#E6E3DC] dark:divide-[#383838]">
                    {recentOrders.map((order) => (
                      <div
                        key={order._id}
                        className="flex flex-col gap-3 py-3.5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <Link
                          href={`/orders/${order._id}`}
                          className="group min-w-0 flex-1"
                        >
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span className="font-mono text-xs font-semibold text-[#1E1E1E] tabular-nums group-hover:text-[#C9A227] dark:text-[#F5F3EF] dark:group-hover:text-[#D4B13E]">
                              #{order.orderNumber}
                            </span>
                            <OrderStatusBadge status={order.status} />
                          </div>
                          <p className="mt-1 text-xs text-[#74706A] dark:text-[#AAA69E]">
                            {formatDateTime(order.createdAt)} &bull;{' '}
                            {order.items.length}{' '}
                            {order.items.length === 1 ? 'item' : 'items'}
                            {(() => {
                              const sizes = order.items
                                .map((it) => it.size)
                                .filter(Boolean) as string[];
                              if (sizes.length === 0) return '';
                              return ` · ${sizes.length === 1 ? 'Size' : 'Sizes'}: ${sizes.join(', ')}`;
                            })()}
                          </p>
                        </Link>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-display text-lg font-semibold text-[#1E1E1E] tabular-nums dark:text-[#F5F3EF]">
                            {formatINR(order.totalAmount)}
                          </span>
                          <BuyAgainButton
                            orderId={order._id}
                            items={order.items}
                            onResult={setBuyAgainResult}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Editable Profile Details */}
              <ProfileSection
                user={user}
                token={token}
                onUpdated={refreshUser}
              />
            </>
          )}

          {activeTab === 'orders' && (
            <section className="min-w-0 space-y-5">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6E3DC] pb-4 dark:border-[#383838]">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
                    Order History
                  </p>
                  <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                    Your Orders
                  </h2>
                </div>
                <Link
                  href="/orders"
                  className="text-xs font-semibold underline underline-offset-4 hover:text-[#C9A227] dark:hover:text-[#D4B13E]"
                >
                  Open full Orders page
                </Link>
              </div>

              {buyAgainResult && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-xs font-medium ${
                    buyAgainResult.tone === 'success'
                      ? 'border-[#2D6A4F]/30 bg-[#2D6A4F]/10 text-[#2D6A4F] dark:border-[#6EE7B7]/35 dark:bg-[#6EE7B7]/10 dark:text-[#6EE7B7]'
                      : buyAgainResult.tone === 'warning'
                        ? 'border-[#9A6700]/30 bg-[#9A6700]/10 text-[#9A6700] dark:border-[#FBBF24]/35 dark:bg-[#FBBF24]/10 dark:text-[#FCD34D]'
                        : 'border-[#B42318]/30 bg-[#B42318]/5 text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]'
                  }`}
                >
                  <span>{buyAgainResult.message}</span>
                  {buyAgainResult.addedCount > 0 && (
                    <Link
                      href="/cart"
                      className="font-semibold underline underline-offset-4"
                    >
                      View Cart
                    </Link>
                  )}
                </div>
              )}

              {loadingOrders ? (
                <div className="h-44 animate-pulse rounded-xl border border-[#E6E3DC] bg-[#EFECE6] dark:border-[#383838] dark:bg-[#222222]" />
              ) : ordersError ? (
                <div className="rounded-xl border border-[#B42318]/30 bg-[#B42318]/5 px-4 py-3 text-xs text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]">
                  {ordersError}
                </div>
              ) : orders.length === 0 ? (
                <div className="rounded-xl border border-[#E6E3DC] bg-white px-6 py-12 text-center dark:border-[#383838] dark:bg-[#222222]">
                  <Package className="mx-auto h-8 w-8 text-[#74706A] dark:text-[#AAA69E]" />
                  <p className="mt-3 font-display text-lg font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                    No orders yet
                  </p>
                  <Link
                    href="/"
                    className="mt-4 inline-flex rounded-lg bg-[#1E1E1E] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#F8F7F4] dark:bg-[#F5F3EF] dark:text-[#171717]"
                  >
                    Start Shopping
                  </Link>
                </div>
              ) : (
                <div className="space-y-3">
                  {orders.map((order) => (
                    <div
                      key={order._id}
                      className="flex flex-col gap-3 rounded-xl border border-[#E6E3DC] bg-white p-5 transition-colors hover:border-[#C9A227] sm:flex-row sm:items-center sm:justify-between dark:border-[#383838] dark:bg-[#222222] dark:hover:border-[#D4B13E]"
                    >
                      <Link
                        href={`/orders/${order._id}`}
                        className="group min-w-0 flex-1"
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono text-sm font-semibold text-[#1E1E1E] tabular-nums group-hover:text-[#C9A227] dark:text-[#F5F3EF] dark:group-hover:text-[#D4B13E]">
                            #{order.orderNumber}
                          </span>
                          <OrderStatusBadge status={order.status} />
                        </div>
                        <p className="mt-1 text-xs text-[#74706A] dark:text-[#AAA69E]">
                          Placed {formatDateTime(order.createdAt)} &bull;{' '}
                          {order.items.length}{' '}
                          {order.items.length === 1 ? 'item' : 'items'}
                          {(() => {
                            const sizes = order.items
                              .map((it) => it.size)
                              .filter(Boolean) as string[];
                            if (sizes.length === 0) return '';
                            return ` · ${sizes.length === 1 ? 'Size' : 'Sizes'}: ${sizes.join(', ')}`;
                          })()}
                        </p>
                      </Link>
                      <div className="flex flex-wrap items-center justify-between gap-3 sm:flex-col sm:items-end sm:gap-2">
                        <span className="font-display text-xl font-semibold text-[#1E1E1E] tabular-nums dark:text-[#F5F3EF]">
                          {formatINR(order.totalAmount)}
                        </span>
                        <div className="flex items-center gap-3">
                          <BuyAgainButton
                            orderId={order._id}
                            items={order.items}
                            onResult={setBuyAgainResult}
                          />
                          <Link
                            href={`/orders/${order._id}`}
                            className="text-xs font-semibold text-[#1E1E1E] hover:text-[#C9A227] dark:text-[#F5F3EF] dark:hover:text-[#D4B13E]"
                          >
                            Details &rarr;
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {activeTab === 'wishlist' && <WishlistSection />}

          {activeTab === 'addresses' && (
            <AddressesSection
              addresses={addresses}
              token={token}
              defaultName={user.name}
              defaultPhone={user.phone}
              onChanged={refreshUser}
            />
          )}

          {activeTab === 'security' && (
            <SecuritySection
              authProvider={user.authProvider ?? 'local'}
              token={token}
              onTokenUpdated={updateToken}
              onLogout={logout}
            />
          )}
        </div>
      </div>
    </div>
  );
}
