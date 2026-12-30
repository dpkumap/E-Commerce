'use client';

import { Sparkles } from 'lucide-react';

export function openAiStylistDrawer(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('crownmode:open-ai-stylist'));
  }
}

export function AiStylistTriggerButton({
  label = 'Try AI Stylist',
  className = '',
}: {
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={openAiStylistDrawer}
      className={className}
    >
      <Sparkles className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
