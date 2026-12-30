'use client';

import { Heart } from 'lucide-react';
import { useWishlist } from '@/context/WishlistContext';

export function WishlistHeartButton({
  productId,
  variant = 'card',
}: {
  productId: number;
  variant?: 'card' | 'detail';
}) {
  const { isWishlisted, toggleWishlist } = useWishlist();
  const saved = isWishlisted(productId);

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    void toggleWishlist(productId);
  };

  if (variant === 'detail') {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
        aria-pressed={saved}
        className={`inline-flex items-center justify-center gap-2 rounded-lg border px-5 py-3.5 text-sm font-semibold tracking-wide transition-colors duration-150 ${
          saved
            ? 'border-[#C9A227] bg-[#C9A227]/12 text-[#1E1E1E] dark:border-[#D4B13E] dark:bg-[#D4B13E]/15 dark:text-[#D4B13E]'
            : 'border-[#E6E3DC] bg-white text-[#1E1E1E] hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]'
        }`}
      >
        <Heart
          className={`h-4 w-4 transition-transform duration-150 ease-out ${
            saved
              ? 'scale-105 fill-[#C9A227] text-[#C9A227] dark:fill-[#D4B13E] dark:text-[#D4B13E]'
              : ''
          }`}
          aria-hidden="true"
        />
        <span>{saved ? 'Saved' : 'Add to Wishlist'}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={saved ? 'Remove from wishlist' : 'Add to wishlist'}
      aria-pressed={saved}
      className={`absolute right-2.5 top-2.5 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border transition-all duration-150 ease-out hover:scale-105 ${
        saved
          ? 'border-[#C9A227] bg-[#171717] text-[#D4B13E]'
          : 'border-[#E6E3DC] bg-white/95 text-[#1E1E1E] hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#222222]/95 dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]'
      }`}
    >
      <Heart
        className={`h-4 w-4 transition-transform duration-150 ease-out ${
          saved ? 'fill-[#D4B13E] text-[#D4B13E]' : ''
        }`}
        aria-hidden="true"
      />
    </button>
  );
}
