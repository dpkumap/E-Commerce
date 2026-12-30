import Link from 'next/link';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-[#E6E3DC] bg-[#F8F7F4] pt-14 pb-8 text-[#1E1E1E] transition-colors duration-150 print:hidden dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF]">
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-12">
        <div className="grid gap-10 border-b border-[#E6E3DC] pb-12 sm:grid-cols-2 lg:grid-cols-12 dark:border-[#383838]">
          {/* Brand Column */}
          <div className="space-y-4 lg:col-span-4">
            <div className="flex items-center gap-2">
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="text-[#C9A227]"
              >
                <path
                  d="M3 18H21V20H3V18ZM3 7L7.5 11.5L12 5L16.5 11.5L21 7V16H3V7Z"
                  fill="currentColor"
                />
              </svg>
              <span className="font-display text-lg font-semibold tracking-tight">
                CROWNMODE
              </span>
            </div>
            <p className="max-w-xs text-sm leading-relaxed text-[#74706A] dark:text-[#AAA69E]">
              Contemporary Indian fashion marketplace crafted for Men, Women,
              and Kids with semantic search and intelligent styling.
            </p>
          </div>

          {/* Shop */}
          <div className="space-y-3 lg:col-span-2">
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em]">
              Shop
            </h3>
            <ul className="space-y-2 text-sm text-[#74706A] dark:text-[#AAA69E]">
              <li>
                <Link
                  href="/mens"
                  className="transition-colors hover:text-[#1E1E1E] dark:hover:text-[#F5F3EF]"
                >
                  Men
                </Link>
              </li>
              <li>
                <Link
                  href="/womens"
                  className="transition-colors hover:text-[#1E1E1E] dark:hover:text-[#F5F3EF]"
                >
                  Women
                </Link>
              </li>
              <li>
                <Link
                  href="/kids"
                  className="transition-colors hover:text-[#1E1E1E] dark:hover:text-[#F5F3EF]"
                >
                  Kids
                </Link>
              </li>
              <li>
                <Link
                  href="/search"
                  className="transition-colors hover:text-[#1E1E1E] dark:hover:text-[#F5F3EF]"
                >
                  AI Search
                </Link>
              </li>
            </ul>
          </div>

          {/* Account */}
          <div className="space-y-3 lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em]">
              Account
            </h3>
            <ul className="space-y-2 text-sm text-[#74706A] dark:text-[#AAA69E]">
              <li>
                <Link
                  href="/cart"
                  className="transition-colors hover:text-[#1E1E1E] dark:hover:text-[#F5F3EF]"
                >
                  Shopping Bag
                </Link>
              </li>
              <li>
                <Link
                  href="/orders"
                  className="transition-colors hover:text-[#1E1E1E] dark:hover:text-[#F5F3EF]"
                >
                  Order History
                </Link>
              </li>
              <li>
                <Link
                  href="/login"
                  className="transition-colors hover:text-[#1E1E1E] dark:hover:text-[#F5F3EF]"
                >
                  Sign In / Register
                </Link>
              </li>
            </ul>
          </div>

          {/* Trust & Contact */}
          <div className="space-y-3 lg:col-span-3">
            <h3 className="text-xs font-semibold uppercase tracking-[0.1em]">
              About &amp; Payments
            </h3>
            <p className="text-sm leading-relaxed text-[#74706A] dark:text-[#AAA69E]">
              Prices listed in INR (₹) and verified server-side. Checkout is
              protected by Razorpay and atomic stock reservations.
            </p>
            <p className="text-sm text-[#74706A] dark:text-[#AAA69E]">
              care@crownmode.in
            </p>
          </div>
        </div>

        <div className="flex flex-col items-center justify-between gap-3 pt-6 text-xs text-[#74706A] sm:flex-row dark:text-[#AAA69E]">
          <p>© {new Date().getFullYear()} CrownMode. All rights reserved.</p>
          <p>Men · Women · Kids · INR (₹)</p>
        </div>
      </div>
    </footer>
  );
}
