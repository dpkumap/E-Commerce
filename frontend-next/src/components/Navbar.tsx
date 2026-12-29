'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LogOut,
  Menu,
  Package,
  Search,
  ShoppingBag,
  User,
  X,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';

const NAV_LINKS = [
  { href: '/', label: 'Shop' },
  { href: '/mens', label: 'Men' },
  { href: '/womens', label: 'Women' },
  { href: '/kids', label: 'Kids' },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { totalItems, syncNotice, dismissSyncNotice } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [query, setQuery] = useState('');

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      router.push('/search');
    } else {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    }
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-neutral-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Brand */}
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 text-[#333333]"
        >
          <Image
            src="/images/logo34.png"
            alt="CrownMode logo"
            width={36}
            height={36}
            className="h-9 w-9 rounded-lg object-contain"
          />
          <span className="text-lg font-extrabold tracking-tight">
            Crown<span className="text-[#c9a400]">Mode</span>
          </span>
        </Link>

        {/* Desktop nav */}
        <nav className="hidden items-center gap-6 md:flex" aria-label="Main">
          {NAV_LINKS.map((link) => {
            const active =
              link.href === '/'
                ? pathname === '/'
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`relative py-1 text-sm font-medium transition ${
                  active
                    ? 'text-[#333333]'
                    : 'text-neutral-500 hover:text-[#333333]'
                }`}
              >
                {link.label}
                {active && (
                  <span className="absolute inset-x-0 -bottom-0.5 h-0.5 rounded-full bg-[#FFD700]" />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Search form */}
        <form
          onSubmit={handleSearch}
          className="hidden max-w-xs flex-1 items-center rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1.5 focus-within:border-[#333333] focus-within:bg-white lg:flex"
        >
          <Search className="mr-2 h-4 w-4 text-neutral-400" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="AI search: casual jackets under ₹1500"
            aria-label="Search products"
            className="w-full bg-transparent text-sm text-[#333333] outline-none placeholder:text-neutral-400"
          />
        </form>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          <Link
            href="/search"
            aria-label="Search"
            className="rounded-full p-2 text-neutral-600 hover:bg-neutral-100 hover:text-[#333333] lg:hidden"
          >
            <Search className="h-5 w-5" />
          </Link>

          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <Link
                href="/orders"
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-medium text-[#333333] transition hover:border-[#333333]"
              >
                <Package className="h-3.5 w-3.5" />
                Orders
              </Link>
              <button
                type="button"
                onClick={logout}
                title={`Signed in as ${user.email}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200 px-3 py-1.5 text-xs font-medium text-neutral-600 transition hover:border-rose-300 hover:text-rose-700"
              >
                <LogOut className="h-3.5 w-3.5" />
                Logout
              </button>
            </div>
          ) : (
            <Link
              href="/login"
              className="hidden items-center gap-1.5 rounded-full border border-[#333333] px-4 py-1.5 text-xs font-semibold text-[#333333] transition hover:bg-[#333333] hover:text-[#FFD700] sm:inline-flex"
            >
              <User className="h-3.5 w-3.5" />
              Login
            </Link>
          )}

          <Link
            href="/cart"
            aria-label={`Cart with ${totalItems} items`}
            className="relative inline-flex items-center justify-center rounded-full bg-[#333333] p-2 text-white transition hover:bg-black"
          >
            <ShoppingBag className="h-4 w-4" />
            {totalItems > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FFD700] px-1 text-[10px] font-bold text-[#333333]">
                {totalItems > 99 ? '99+' : totalItems}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle menu"
            className="rounded-full p-2 text-neutral-700 hover:bg-neutral-100 md:hidden"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-neutral-200 bg-white px-4 pb-4 pt-3 md:hidden">
          <form
            onSubmit={handleSearch}
            className="mb-3 flex items-center rounded-full border border-neutral-200 bg-neutral-50 px-3 py-2"
          >
            <Search className="mr-2 h-4 w-4 text-neutral-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search CrownMode..."
              className="w-full bg-transparent text-sm outline-none"
            />
          </form>
          <nav className="flex flex-col gap-1">
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-[#333333] hover:bg-neutral-100"
              >
                {link.label}
              </Link>
            ))}
            <div className="my-1 border-t border-neutral-100" />
            {user ? (
              <>
                <Link
                  href="/orders"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-[#333333] hover:bg-neutral-100"
                >
                  My Orders
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="rounded-lg px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                >
                  Logout ({user.name})
                </button>
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-semibold text-[#333333] hover:bg-neutral-100"
              >
                Login / Sign Up
              </Link>
            )}
          </nav>
        </div>
      )}

      {/* Guest cart sync warning */}
      {syncNotice && (
        <div className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-2">
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={dismissSyncNotice}
              className="font-semibold underline hover:text-black"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
