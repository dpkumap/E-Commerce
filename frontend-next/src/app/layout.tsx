import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { AiChatDrawer } from '@/components/AiChatDrawer';
import { Footer } from '@/components/Footer';
import { Navbar } from '@/components/Navbar';
import { AuthProvider } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import './globals.css';

export const metadata: Metadata = {
  title: 'CrownMode — AI-Powered Fashion Storefront',
  description:
    'Shop Men, Women & Kids apparel in INR (₹) with semantic search, live AI styling assistance, and secure Razorpay checkout.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen flex-col antialiased">
        <AuthProvider>
          <CartProvider>
            <Navbar />
            <main className="flex-1">{children}</main>
            <Footer />
            <AiChatDrawer />
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
