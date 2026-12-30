import { Suspense } from 'react';
import { AccountDashboard } from '@/components/account/AccountDashboard';

export const dynamic = 'force-dynamic';

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-12">
          <div className="h-72 animate-pulse rounded-xl border border-[#E6E3DC] bg-[#EFECE6] dark:border-[#383838] dark:bg-[#222222]" />
        </div>
      }
    >
      <AccountDashboard />
    </Suspense>
  );
}
