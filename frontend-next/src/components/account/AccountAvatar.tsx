'use client';

import { useState } from 'react';

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'CM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AccountAvatar({
  name,
  avatar,
  size = 'md',
}: {
  name: string;
  avatar?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(avatar && avatar !== failedUrl);

  const dims =
    size === 'lg'
      ? 'h-16 w-16 text-lg'
      : size === 'sm'
        ? 'h-10 w-10 text-xs'
        : 'h-12 w-12 text-sm';

  if (showImage && avatar) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={avatar}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(avatar)}
        className={`${dims} shrink-0 rounded-full border border-[#E6E3DC] object-cover dark:border-[#383838]`}
      />
    );
  }

  return (
    <span
      aria-hidden="true"
      className={`${dims} inline-flex shrink-0 items-center justify-center rounded-full border border-[#C9A227]/40 bg-[#171717] font-display font-semibold tracking-wide text-[#D4B13E] dark:bg-[#2A2A2A]`}
    >
      {getInitials(name)}
    </span>
  );
}
