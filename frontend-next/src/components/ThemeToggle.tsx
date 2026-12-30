'use client';

import { Moon, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';

const THEME_STORAGE_KEY = 'crownmode_theme';

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const [isDark, setIsDark] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    setIsDark(document.documentElement.classList.contains('dark'));
  }, []);

  const toggle = () => {
    const next = !document.documentElement.classList.contains('dark');
    document.documentElement.classList.toggle('dark', next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
    } catch {
      // Ignore storage errors in restricted contexts.
    }
    setIsDark(next);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[#E6E3DC] bg-white text-[#1E1E1E] transition-colors duration-150 hover:border-[#C9A227] focus-visible:outline-2 focus-visible:outline-[#C9A227] dark:border-[#383838] dark:bg-[#222222] dark:text-[#F5F3EF] ${
        compact ? 'w-10 px-0' : 'px-3.5 text-xs font-semibold tracking-wide'
      }`}
    >
      {mounted && isDark ? (
        <Sun className="h-4 w-4 text-[#D4B13E]" />
      ) : (
        <Moon className="h-4 w-4 text-[#C9A227]" />
      )}
      {!compact && <span>{mounted && isDark ? 'Light' : 'Dark'}</span>}
    </button>
  );
}
