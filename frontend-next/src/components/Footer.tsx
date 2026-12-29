import Image from 'next/image';
import Link from 'next/link';

export function Footer() {
  return (
    <footer className="mt-16 border-t border-neutral-200 bg-[#333333] text-neutral-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
        <div className="space-y-3">
          <div className="flex items-center gap-2.5 text-white">
            <Image
              src="/images/logo34.png"
              alt="CrownMode logo"
              width={32}
              height={32}
              className="h-8 w-8 rounded-lg bg-white object-contain p-0.5"
            />
            <span className="text-lg font-extrabold tracking-tight">
              Crown<span className="text-[#FFD700]">Mode</span>
            </span>
          </div>
          <p className="text-sm text-neutral-400">
            Everyday fashion for Men, Women &amp; Kids — now powered by
            AI semantic search and instant shopping assistance.
          </p>
        </div>

        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">
            Collections
          </h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/mens" className="hover:text-[#FFD700]">
                Men
              </Link>
            </li>
            <li>
              <Link href="/womens" className="hover:text-[#FFD700]">
                Women
              </Link>
            </li>
            <li>
              <Link href="/kids" className="hover:text-[#FFD700]">
                Kids
              </Link>
            </li>
            <li>
              <Link href="/search" className="hover:text-[#FFD700]">
                AI Semantic Search
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">
            Account
          </h4>
          <ul className="space-y-2 text-sm">
            <li>
              <Link href="/cart" className="hover:text-[#FFD700]">
                Shopping Cart
              </Link>
            </li>
            <li>
              <Link href="/orders" className="hover:text-[#FFD700]">
                Order History
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-[#FFD700]">
                Login / Sign Up
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="mb-3 text-xs font-semibold uppercase tracking-wider text-white">
            Payments &amp; Trust
          </h4>
          <p className="text-sm text-neutral-400">
            All prices are listed in INR (₹) and verified server-side. Checkout
            is secured with Razorpay and atomic stock reservations.
          </p>
        </div>
      </div>

      <div className="border-t border-white/10 px-4 py-4 text-center text-xs text-neutral-400">
        © {new Date().getFullYear()} CrownMode. All rights reserved.
      </div>
    </footer>
  );
}
