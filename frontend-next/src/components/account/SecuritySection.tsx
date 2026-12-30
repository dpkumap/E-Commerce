'use client';

import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  KeyRound,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { ApiError, changePassword, logoutAllDevices } from '@/lib/api';
import type { AuthProvider } from '@/lib/types';

function getProviderLabel(provider: AuthProvider): string {
  if (provider === 'google') return 'Google Account';
  if (provider === 'both') return 'Email & Google';
  return 'Email & Password';
}

export function SecuritySection({
  authProvider,
  token,
  onTokenUpdated,
  onLogout,
}: {
  authProvider: AuthProvider;
  token: string;
  onTokenUpdated: (newToken: string) => void;
  onLogout: () => void;
}) {
  const router = useRouter();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [revoking, setRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  const canChangePassword =
    authProvider === 'local' || authProvider === 'both';

  const handlePasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 8 || newPassword.length > 72) {
      setPasswordError('New password must be between 8 and 72 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setSavingPassword(true);
    try {
      const res = await changePassword(token, {
        currentPassword,
        newPassword,
      });
      onTokenUpdated(res.token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess(res.message);
    } catch (err) {
      setPasswordError(
        err instanceof ApiError
          ? err.message
          : 'Could not update password.',
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const handleLogoutAll = async () => {
    setRevoking(true);
    setRevokeError(null);
    try {
      await logoutAllDevices(token);
      onLogout();
      router.push('/login');
    } catch (err) {
      setRevokeError(
        err instanceof ApiError
          ? err.message
          : 'Could not sign out of all devices.',
      );
      setRevoking(false);
    }
  };

  const inputClasses =
    'w-full rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#1E1E1E] placeholder:text-[#74706A] outline-none transition-colors focus:border-[#C9A227] focus:ring-1 focus:ring-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:placeholder:text-[#AAA69E] dark:focus:border-[#D4B13E]';
  const labelClasses =
    'mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#1E1E1E] dark:text-[#F5F3EF]';

  return (
    <div className="min-w-0 space-y-6">
      {/* Login Method Card */}
      <section className="rounded-xl border border-[#E6E3DC] bg-white p-5 sm:p-7 dark:border-[#383838] dark:bg-[#222222]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
              Authentication
            </p>
            <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              Security &amp; Login Methods
            </h2>
          </div>

          <span className="inline-flex items-center gap-1.5 rounded-sm border border-[#C9A227]/40 bg-[#C9A227]/10 px-3 py-1 font-mono text-[11px] font-semibold uppercase tracking-[0.06em] text-[#1E1E1E] dark:border-[#D4B13E]/40 dark:text-[#D4B13E]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#C9A227]" />
            {getProviderLabel(authProvider)}
          </span>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-[#74706A] dark:text-[#AAA69E]">
          {authProvider === 'google'
            ? 'Your CrownMode account is secured by Google Sign-In. Password changes are managed through your Google account settings.'
            : authProvider === 'both'
              ? 'You can sign in with either your email password or Google. Updating your password signs out older active sessions.'
              : 'You sign in using your email address and password. Updating your password automatically revokes other active sessions.'}
        </p>
      </section>

      {/* Change Password or Google Info Card */}
      {canChangePassword ? (
        <section className="rounded-xl border border-[#E6E3DC] bg-white p-5 sm:p-7 dark:border-[#383838] dark:bg-[#222222]">
          <div className="flex items-center gap-2 border-b border-[#E6E3DC] pb-4 dark:border-[#383838]">
            <KeyRound className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
            <h3 className="font-display text-xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              Change Password
            </h3>
          </div>

          {passwordError && (
            <div className="mt-4 rounded-lg border border-[#B42318]/30 bg-[#B42318]/5 px-4 py-3 text-xs font-medium text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]">
              {passwordError}
            </div>
          )}

          {passwordSuccess && (
            <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#2D6A4F]/30 bg-[#2D6A4F]/10 px-4 py-3 text-xs font-medium text-[#2D6A4F] dark:border-[#6EE7B7]/35 dark:bg-[#6EE7B7]/10 dark:text-[#6EE7B7]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4">
            <div className="min-w-0">
              <label htmlFor="sec-current-pw" className={labelClasses}>
                Current Password
              </label>
              <input
                id="sec-current-pw"
                type="password"
                required
                maxLength={72}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={inputClasses}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="min-w-0">
                <label htmlFor="sec-new-pw" className={labelClasses}>
                  New Password (8–72 chars)
                </label>
                <input
                  id="sec-new-pw"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className={inputClasses}
                />
              </div>

              <div className="min-w-0">
                <label htmlFor="sec-confirm-pw" className={labelClasses}>
                  Confirm New Password
                </label>
                <input
                  id="sec-confirm-pw"
                  type="password"
                  required
                  minLength={8}
                  maxLength={72}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={inputClasses}
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={savingPassword}
                className="rounded-lg bg-[#1E1E1E] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#F8F7F4] transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-[#F5F3EF] dark:text-[#171717]"
              >
                {savingPassword ? 'Updating…' : 'Update Password'}
              </button>
            </div>
          </form>
        </section>
      ) : (
        <section className="rounded-xl border border-[#E6E3DC] bg-[#EFECE6]/70 p-5 sm:p-6 dark:border-[#383838] dark:bg-[#222222]">
          <h3 className="font-display text-lg font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
            Managed via Google Sign-In
          </h3>
          <p className="mt-1.5 text-sm leading-relaxed text-[#74706A] dark:text-[#AAA69E]">
            This account does not have a local CrownMode password set. Continue
            signing in securely with Google.
          </p>
        </section>
      )}

      {/* Active Sessions / Logout All */}
      <section className="rounded-xl border border-[#B42318]/25 bg-white p-5 sm:p-7 dark:border-[#F87171]/25 dark:bg-[#222222]">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-lg">
            <h3 className="font-display text-xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              Active Sessions
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#74706A] dark:text-[#AAA69E]">
              Sign out everywhere immediately by incrementing your account&apos;s
              token version. Every device — including this browser — will need
              to sign in again.
            </p>
          </div>

          {confirmLogoutAll ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={revoking}
                onClick={() => void handleLogoutAll()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#B42318] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-white transition-opacity hover:opacity-90 disabled:opacity-50"
              >
                <LogOut className="h-3.5 w-3.5" />
                {revoking ? 'Signing out…' : 'Confirm Sign Out All'}
              </button>
              <button
                type="button"
                disabled={revoking}
                onClick={() => setConfirmLogoutAll(false)}
                className="rounded-lg border border-[#E6E3DC] px-4 py-2.5 text-xs font-semibold text-[#1E1E1E] hover:border-[#1E1E1E] dark:border-[#383838] dark:text-[#F5F3EF]"
              >
                Cancel
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmLogoutAll(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#B42318] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#B42318] transition-colors hover:bg-[#B42318] hover:text-white dark:border-[#F87171] dark:text-[#FCA5A5] dark:hover:bg-[#B42318] dark:hover:text-white"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out of all devices
            </button>
          )}
        </div>

        {revokeError && (
          <p className="mt-3 text-xs font-medium text-[#B42318] dark:text-[#FCA5A5]">
            {revokeError}
          </p>
        )}
      </section>
    </div>
  );
}
