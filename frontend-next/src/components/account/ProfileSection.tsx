'use client';

import { CheckCircle2, UserCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, updateProfile } from '@/lib/api';
import type { AuthUser } from '@/lib/types';

const PHONE_REGEX = /^[+]?[0-9][0-9\s-]{7,14}$/;

export function ProfileSection({
  user,
  token,
  onUpdated,
}: {
  user: AuthUser;
  token: string;
  onUpdated: () => Promise<AuthUser | null>;
}) {
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    setName(user.name);
    setPhone(user.phone ?? '');
  }, [user.name, user.phone]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const trimmedName = name.trim();
    const trimmedPhone = phone.trim();

    if (trimmedName.length < 2) {
      setError('Full name must be at least 2 characters.');
      return;
    }
    if (trimmedPhone && !PHONE_REGEX.test(trimmedPhone)) {
      setError('Enter a valid mobile number (8–15 digits, e.g. +919876543210).');
      return;
    }

    setSaving(true);
    try {
      await updateProfile(token, {
        name: trimmedName,
        phone: trimmedPhone,
      });
      await onUpdated();
      setSuccess('Profile details updated.');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not update profile details.',
      );
    } finally {
      setSaving(false);
    }
  };

  const inputClasses =
    'w-full rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#1E1E1E] placeholder:text-[#74706A] outline-none transition-colors focus:border-[#C9A227] focus:ring-1 focus:ring-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:placeholder:text-[#AAA69E] dark:focus:border-[#D4B13E]';
  const labelClasses =
    'mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#1E1E1E] dark:text-[#F5F3EF]';

  return (
    <section
      id="profile-details"
      className="min-w-0 rounded-xl border border-[#E6E3DC] bg-white p-5 sm:p-7 dark:border-[#383838] dark:bg-[#222222]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E3DC] pb-4 dark:border-[#383838]">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
            Personal Information
          </p>
          <h2 className="mt-0.5 font-display text-xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
            Profile Details
          </h2>
        </div>
        <UserCheck className="h-4 w-4 text-[#C9A227]" aria-hidden="true" />
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-[#B42318]/30 bg-[#B42318]/5 px-4 py-3 text-xs font-medium text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]">
          {error}
        </div>
      )}

      {success && (
        <div className="mt-4 flex items-center gap-2 rounded-lg border border-[#2D6A4F]/30 bg-[#2D6A4F]/10 px-4 py-3 text-xs font-medium text-[#2D6A4F] dark:border-[#6EE7B7]/35 dark:bg-[#6EE7B7]/10 dark:text-[#6EE7B7]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="min-w-0">
            <label htmlFor="account-full-name" className={labelClasses}>
              Full Name
            </label>
            <input
              id="account-full-name"
              type="text"
              required
              minLength={2}
              maxLength={80}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSuccess(null);
              }}
              className={inputClasses}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="account-phone" className={labelClasses}>
              Mobile Number
            </label>
            <input
              id="account-phone"
              type="tel"
              placeholder="+919876543210"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setSuccess(null);
              }}
              className={`${inputClasses} tabular-nums`}
            />
          </div>
        </div>

        <div className="min-w-0">
          <label htmlFor="account-email" className={labelClasses}>
            Email Address
          </label>
          <input
            id="account-email"
            type="email"
            value={user.email}
            readOnly
            disabled
            className="w-full cursor-not-allowed rounded-lg border border-[#E6E3DC] bg-[#EFECE6] px-3.5 py-2.5 text-sm text-[#74706A] dark:border-[#383838] dark:bg-[#2A2A2A] dark:text-[#AAA69E]"
          />
          <p className="mt-1 text-[11px] text-[#74706A] dark:text-[#AAA69E]">
            Email cannot be changed here to keep your orders and sign-in method
            linked securely.
          </p>
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center rounded-lg bg-[#1E1E1E] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.1em] text-[#F8F7F4] transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-[#F5F3EF] dark:text-[#171717]"
          >
            {saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>
    </section>
  );
}
