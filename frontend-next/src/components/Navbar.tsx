'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  ChevronDown,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  Search,
  Shield,
  ShoppingBag,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '@/context/AuthContext';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { openAiStylistDrawer } from './AiStylistTrigger';
import { ThemeToggle } from './ThemeToggle';

const NAV_LINKS = [
  { href: '/mens', label: 'Men' },
  { href: '/womens', label: 'Women' },
  { href: '/kids', label: 'Kids' },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { totalItems, syncNotice, dismissSyncNotice } = useCart();
  const { count: wishlistCount, error: wishlistError, dismissError: dismissWishlistError } =
    useWishlist();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [query, setQuery] = useState('');
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setAccountOpen(false);
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!accountOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (
        accountMenuRef.current &&
        !accountMenuRef.current.contains(e.target as Node)
      ) {
        setAccountOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [accountOpen]);

  const handleSearch = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      router.push('/search');
    } else {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    }
    setSearchOpen(false);
    setMobileOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#E6E3DC] bg-[#F8F7F4] transition-colors duration-150 print:hidden dark:border-[#383838] dark:bg-[#171717]">
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:h-20 sm:px-6 lg:px-12">
        {/* Left: Mobile Menu + Brand + Primary Category Links */}
        <div className="flex items-center gap-3 sm:gap-8 lg:gap-10">
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label="Toggle navigation menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E6E3DC] bg-white text-[#1E1E1E] md:hidden dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>

          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 rounded-sm focus-visible:outline-2 focus-visible:outline-[#C9A227]"
          >
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0 text-[#C9A227]"
            >
              <path
                d="M3 18H21V20H3V18ZM3 7L7.5 11.5L12 5L16.5 11.5L21 7V16H3V7Z"
                fill="currentColor"
              />
            </svg>
            <span className="font-display text-lg font-semibold tracking-tight text-[#1E1E1E] sm:text-xl dark:text-[#F5F3EF]">
              CROWNMODE
            </span>
          </Link>

          <nav
            className="hidden items-center gap-6 md:flex lg:gap-8"
            aria-label="Primary categories"
          >
            {NAV_LINKS.map((link) => {
              const active = pathname.startsWith(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`relative py-1 text-sm font-semibold tracking-wide transition-colors duration-150 ${
                    active
                      ? 'text-[#1E1E1E] dark:text-[#F5F3EF]'
                      : 'text-[#74706A] hover:text-[#1E1E1E] dark:text-[#AAA69E] dark:hover:text-[#F5F3EF]'
                  }`}
                >
                  {link.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-0.5 h-0.5 bg-[#C9A227]" />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Search, AI Stylist Pill, Cart, Account/Logout, Theme Toggle */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Desktop expandable search */}
          <div className="hidden items-center gap-2 lg:flex">
            {searchOpen && (
              <form onSubmit={handleSearch} className="w-60">
                <input
                  type="search"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search shirts, jackets, ₹…"
                  aria-label="Search CrownMode catalog"
                  className="w-full rounded-lg border border-[#E6E3DC] bg-white px-3.5 py-2 text-xs text-[#1E1E1E] outline-none placeholder:text-[#74706A] focus:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:placeholder:text-[#AAA69E]"
                />
              </form>
            )}
            <button
              type="button"
              onClick={() => setSearchOpen((prev) => !prev)}
              aria-label="Toggle search bar"
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E6E3DC] bg-white text-[#1E1E1E] transition-colors duration-150 hover:border-[#1E1E1E] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:border-[#C9A227]"
            >
              <Search className="h-4 w-4" />
            </button>
          </div>

          <Link
            href="/search"
            aria-label="Search catalog"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E6E3DC] bg-white text-[#1E1E1E] lg:hidden dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF]"
          >
            <Search className="h-4 w-4" />
          </Link>

          {/* AI Stylist Pill */}
          <button
            type="button"
            onClick={openAiStylistDrawer}
            className="group hidden items-center gap-1.5 rounded-full border border-[#C9A227] bg-white px-4 py-2 text-xs font-semibold tracking-wider text-[#1E1E1E] transition-colors duration-150 hover:bg-[#C9A227] hover:text-[#1E1E1E] sm:inline-flex dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:bg-[#C9A227] dark:hover:text-[#1E1E1E]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#C9A227] group-hover:text-[#1E1E1E]" />
            AI Stylist
          </button>

          {/* Cart */}
          <Link
            href="/cart"
            aria-label={`Shopping bag with ${totalItems} items`}
            className="relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#E6E3DC] bg-white text-[#1E1E1E] transition-colors duration-150 hover:border-[#1E1E1E] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:border-[#C9A227]"
          >
            <ShoppingBag className="h-4 w-4" />
            {totalItems > 0 && (
              <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1E1E1E] px-1 font-mono text-[10px] font-semibold text-[#F8F7F4] tabular-nums dark:bg-[#F5F3EF] dark:text-[#171717]">
                {totalItems > 99 ? '99+' : totalItems}
              </span>
            )}
          </Link>

          {/* Account Dropdown / Login */}
          {user ? (
            <div ref={accountMenuRef} className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setAccountOpen((prev) => !prev)}
                aria-expanded={accountOpen}
                aria-haspopup="menu"
                aria-label="Open account menu"
                className={`inline-flex h-10 items-center gap-1.5 rounded-full border bg-white px-3 text-xs font-semibold text-[#1E1E1E] transition-colors duration-150 dark:bg-[#222222] dark:text-[#F5F3EF] ${
                  accountOpen
                    ? 'border-[#C9A227] dark:border-[#D4B13E]'
                    : 'border-[#E6E3DC] hover:border-[#1E1E1E] dark:border-[#383838] dark:hover:border-[#C9A227]'
                }`}
              >
                <User className="h-4 w-4 text-[#C9A227]" />
                <span className="max-w-[96px] truncate">{user.name}</span>
                <ChevronDown
                  className={`h-3.5 w-3.5 text-[#74706A] transition-transform dark:text-[#AAA69E] ${
                    accountOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {accountOpen && (
                <div
                  role="menu"
                  className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-xl border border-[#E6E3DC] bg-white py-1.5 dark:border-[#383838] dark:bg-[#222222]"
                >
                  <div className="border-b border-[#E6E3DC] px-4 py-2.5 dark:border-[#383838]">
                    <p className="truncate text-xs font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                      {user.name}
                    </p>
                    <p className="truncate text-[11px] text-[#74706A] dark:text-[#AAA69E]">
                      {user.email}
                    </p>
                  </div>

                  <div className="py-1">
                    <Link
                      role="menuitem"
                      href="/account"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-[#1E1E1E] transition-colors hover:bg-[#EFECE6] dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]"
                    >
                      <LayoutDashboard className="h-3.5 w-3.5 text-[#74706A] dark:text-[#AAA69E]" />
                      Overview
                    </Link>
                    <Link
                      role="menuitem"
                      href="/account?tab=orders"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-[#1E1E1E] transition-colors hover:bg-[#EFECE6] dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]"
                    >
                      <Package className="h-3.5 w-3.5 text-[#74706A] dark:text-[#AAA69E]" />
                      My Orders
                    </Link>
                    <Link
                      role="menuitem"
                      href="/account?tab=wishlist"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center justify-between gap-2.5 px-4 py-2 text-xs font-semibold text-[#1E1E1E] transition-colors hover:bg-[#EFECE6] dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]"
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Heart className="h-3.5 w-3.5 text-[#74706A] dark:text-[#AAA69E]" />
                        Wishlist
                      </span>
                      {wishlistCount > 0 && (
                        <span className="rounded-sm bg-[#EFECE6] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#1E1E1E] tabular-nums dark:bg-[#2A2A2A] dark:text-[#D4B13E]">
                          {wishlistCount}
                        </span>
                      )}
                    </Link>
                    <Link
                      role="menuitem"
                      href="/account?tab=addresses"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-[#1E1E1E] transition-colors hover:bg-[#EFECE6] dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]"
                    >
                      <MapPin className="h-3.5 w-3.5 text-[#74706A] dark:text-[#AAA69E]" />
                      Saved Addresses
                    </Link>
                    <Link
                      role="menuitem"
                      href="/account?tab=security"
                      onClick={() => setAccountOpen(false)}
                      className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-[#1E1E1E] transition-colors hover:bg-[#EFECE6] dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]"
                    >
                      <Shield className="h-3.5 w-3.5 text-[#74706A] dark:text-[#AAA69E]" />
                      Security
                    </Link>
                  </div>

                  <div className="border-t border-[#E6E3DC] pt-1 dark:border-[#383838]">
                    <button
                      role="menuitem"
                      type="button"
                      onClick={() => {
                        setAccountOpen(false);
                        logout();
                      }}
                      className="flex w-full items-center gap-2.5 px-4 py-2 text-left text-xs font-semibold text-[#B42318] transition-colors hover:bg-[#B42318]/5 dark:text-[#FCA5A5] dark:hover:bg-[#F87171]/10"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      Logout
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <Link
              href="/login"
              aria-label="Account and login"
              className="hidden h-10 w-10 items-center justify-center rounded-full border border-[#E6E3DC] bg-white text-[#1E1E1E] transition-colors duration-150 hover:border-[#1E1E1E] md:inline-flex dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:border-[#C9A227]"
            >
              <User className="h-4 w-4" />
            </Link>
          )}

          {/* Theme Toggle */}
          <div className="hidden sm:block">
            <ThemeToggle />
          </div>
          <div className="sm:hidden">
            <ThemeToggle compact />
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E6E3DC] bg-[#F8F7F4] px-4 pb-5 pt-4 md:hidden dark:border-[#383838] dark:bg-[#171717]">
          <form onSubmit={handleSearch} className="mb-4">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search shirts, jackets, budget in ₹…"
              className="w-full rounded-lg border border-[#E6E3DC] bg-white px-3.5 py-2.5 text-sm text-[#1E1E1E] outline-none placeholder:text-[#74706A] focus:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:placeholder:text-[#AAA69E]"
            />
          </form>

          <nav className="flex flex-col gap-1">
            <Link
              href="/"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#1E1E1E] hover:bg-[#EFECE6] dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]"
            >
              Home
            </Link>
            {NAV_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#1E1E1E] hover:bg-[#EFECE6] dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]"
              >
                {link.label}
              </Link>
            ))}
            <button
              type="button"
              onClick={() => {
                setMobileOpen(false);
                openAiStylistDrawer();
              }}
              className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm font-semibold text-[#9E7D14] hover:bg-[#EFECE6] dark:text-[#D4B13E] dark:hover:bg-[#2A2A2A]"
            >
              <Sparkles className="h-4 w-4 text-[#C9A227]" />
              AI Stylist
            </button>

            <div className="my-2 border-t border-[#E6E3DC] dark:border-[#383838]" />

            {user ? (
              <>
                <Link
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#1E1E1E] hover:bg-[#EFECE6] dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]"
                >
                  Account Overview
                </Link>
                <Link
                  href="/account?tab=orders"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#1E1E1E] hover:bg-[#EFECE6] dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]"
                >
                  My Orders
                </Link>
                <Link
                  href="/account?tab=wishlist"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium text-[#1E1E1E] hover:bg-[#EFECE6] dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]"
                >
                  <span>Wishlist</span>
                  {wishlistCount > 0 && (
                    <span className="rounded-sm bg-[#EFECE6] px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums dark:bg-[#2A2A2A] dark:text-[#D4B13E]">
                      {wishlistCount}
                    </span>
                  )}
                </Link>
                <Link
                  href="/account?tab=addresses"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#1E1E1E] hover:bg-[#EFECE6] dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]"
                >
                  Saved Addresses
                </Link>
                <Link
                  href="/account?tab=security"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2.5 text-sm font-medium text-[#1E1E1E] hover:bg-[#EFECE6] dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]"
                >
                  Security
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    setMobileOpen(false);
                  }}
                  className="rounded-lg px-3 py-2.5 text-left text-sm font-medium text-[#B42318] hover:bg-[#EFECE6] dark:text-[#F87171] dark:hover:bg-[#2A2A2A]"
                >
                  Logout ({user.name})
                </button>
              </>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg px-3 py-2.5 text-sm font-semibold text-[#1E1E1E] hover:bg-[#EFECE6] dark:text-[#F5F3EF] dark:hover:bg-[#2A2A2A]"
              >
                Login / Sign Up
              </Link>
            )}
          </nav>
        </div>
      )}

      {/* Guest cart sync warning */}
      {syncNotice && (
        <div className="border-t border-[#C9A227]/40 bg-[#EFECE6] px-4 py-2 text-xs text-[#1E1E1E] dark:bg-[#2A2A2A] dark:text-[#F5F3EF]">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 lg:px-8">
            <span>{syncNotice}</span>
            <button
              type="button"
              onClick={dismissSyncNotice}
              className="font-semibold underline hover:text-[#C9A227]"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Subtle Wishlist error / sync notice */}
      {wishlistError && (
        <div className="border-t border-[#B42318]/25 bg-[#EFECE6] px-4 py-2 text-xs text-[#B42318] dark:bg-[#2A2A2A] dark:text-[#FCA5A5]">
          <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 lg:px-8">
            <span>{wishlistError}</span>
            <button
              type="button"
              onClick={dismissWishlistError}
              className="font-semibold underline hover:opacity-80"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
