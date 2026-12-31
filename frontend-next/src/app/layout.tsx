import type { Metadata } from 'next';
import {
  Playfair_Display,
  Raleway,
  Source_Code_Pro,
} from 'next/font/google';
import type { ReactNode } from 'react';
import { AiChatDrawer } from '@/components/AiChatDrawer';
import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import { QueryProvider } from '@/components/QueryProvider';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { WishlistProvider } from '@/context/WishlistContext';
import './globals.css';

const playfairDisplay = Playfair_Display({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-playfair',
  display: 'swap',
});

const raleway = Raleway({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-raleway',
  display: 'swap',
});

const sourceCodePro = Source_Code_Pro({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-source-code-pro',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'CrownMode — Modern Indian Fashion',
  description:
    'Contemporary apparel for Men, Women & Kids in INR (₹) with semantic search, live AI styling assistance, and secure Razorpay checkout.',
};

// Apply persisted/system theme synchronously before first paint to prevent light/dark flash.
const THEME_INIT_SCRIPT = `(function(){try{var s=localStorage.getItem('crownmode_theme');var d=s==='dark'||(!s&&window.matchMedia('(prefers-color-scheme: dark)').matches);if(d){document.documentElement.classList.add('dark');}else{document.documentElement.classList.remove('dark');}}catch(e){}})();`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${playfairDisplay.variable} ${raleway.variable} ${sourceCodePro.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-screen flex-col bg-[#F8F7F4] font-body text-[#1E1E1E] antialiased selection:bg-[#C9A227] selection:text-[#1E1E1E] dark:bg-[#171717] dark:text-[#F5F3EF]">
        <QueryProvider>
          <AuthProvider>
            <CartProvider>
              <WishlistProvider>
                <Navbar />
                <main className="flex-1">{children}</main>
                <Footer />
                <AiChatDrawer />
              </WishlistProvider>
            </CartProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
