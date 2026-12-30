'use client';

import { CheckCircle2, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import {
  ApiError,
  createAddress,
  deleteAddress,
  updateAddress,
  type AddressInput,
} from '@/lib/api';
import type { AddressLabel, SavedAddress } from '@/lib/types';

const MAX_ADDRESSES = 10;
const LABELS: AddressLabel[] = ['Home', 'Work', 'Other'];
const EMPTY_FORM: AddressInput = {
  label: 'Home',
  fullName: '',
  phone: '',
  line1: '',
  line2: '',
  city: '',
  state: '',
  postalCode: '',
  isDefault: false,
};

export function AddressesSection({
  addresses,
  token,
  defaultName,
  defaultPhone,
  onChanged,
}: {
  addresses: SavedAddress[];
  token: string;
  defaultName: string;
  defaultPhone?: string;
  onChanged: () => Promise<unknown>;
}) {
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressInput>(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const atLimit = addresses.length >= MAX_ADDRESSES;

  const openCreate = () => {
    setError(null);
    setSuccess(null);
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      fullName: defaultName,
      phone: defaultPhone ?? '',
      isDefault: addresses.length === 0,
    });
    setFormOpen(true);
  };

  const openEdit = (addr: SavedAddress) => {
    setError(null);
    setSuccess(null);
    setEditingId(addr.id);
    setForm({
      label: addr.label,
      fullName: addr.fullName,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2 ?? '',
      city: addr.city,
      state: addr.state,
      postalCode: addr.postalCode,
      isDefault: addr.isDefault,
    });
    setFormOpen(true);
  };

  const closeForm = () => {
    setFormOpen(false);
    setEditingId(null);
    setError(null);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setSuccess(null);

    const payload: AddressInput = {
      label: form.label ?? 'Home',
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      line1: form.line1.trim(),
      line2: form.line2?.trim() ?? '',
      city: form.city.trim(),
      state: form.state.trim(),
      postalCode: form.postalCode.trim(),
      isDefault: Boolean(form.isDefault),
    };

    try {
      if (editingId) {
        await updateAddress(token, editingId, payload);
        setSuccess('Address updated.');
      } else {
        await createAddress(token, {
          ...payload,
          ...(payload.line2 ? {} : { line2: undefined }),
        });
        setSuccess('Address saved.');
      }
      await onChanged();
      setFormOpen(false);
      setEditingId(null);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not save address.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetDefault = async (addressId: string) => {
    setBusyId(addressId);
    setError(null);
    setSuccess(null);
    try {
      await updateAddress(token, addressId, { isDefault: true });
      await onChanged();
      setSuccess('Default shipping address updated.');
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not update default address.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (addressId: string) => {
    setBusyId(addressId);
    setError(null);
    setSuccess(null);
    try {
      await deleteAddress(token, addressId);
      await onChanged();
      setConfirmDeleteId(null);
      setSuccess('Address removed.');
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not remove address.',
      );
    } finally {
      setBusyId(null);
    }
  };

  const inputClasses =
    'w-full rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-3.5 py-2.5 text-sm text-[#1E1E1E] placeholder:text-[#74706A] outline-none transition-colors focus:border-[#C9A227] focus:ring-1 focus:ring-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:placeholder:text-[#AAA69E] dark:focus:border-[#D4B13E]';
  const labelClasses =
    'mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#1E1E1E] dark:text-[#F5F3EF]';

  return (
    <section className="min-w-0 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E6E3DC] pb-4 dark:border-[#383838]">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#74706A] dark:text-[#AAA69E]">
            Delivery Book &bull;{' '}
            <span className="font-mono tabular-nums">
              {addresses.length}/{MAX_ADDRESSES}
            </span>
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
            Saved Addresses
          </h2>
        </div>

        <button
          type="button"
          disabled={atLimit && !formOpen}
          onClick={openCreate}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E1E1E] px-4 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#F8F7F4] transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-[#F5F3EF] dark:text-[#171717]"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Address
        </button>
      </div>

      {atLimit && (
        <p className="rounded-lg border border-[#C9A227]/40 bg-[#C9A227]/10 px-4 py-2.5 text-xs text-[#1E1E1E] dark:border-[#D4B13E]/35 dark:bg-[#D4B13E]/10 dark:text-[#F5F3EF]">
          You have reached the maximum of {MAX_ADDRESSES} saved addresses.
          Delete an existing address to add a new one.
        </p>
      )}

      {error && (
        <div className="rounded-lg border border-[#B42318]/30 bg-[#B42318]/5 px-4 py-3 text-xs font-medium text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]">
          {error}
        </div>
      )}

      {success && (
        <div className="flex items-center gap-2 rounded-lg border border-[#2D6A4F]/30 bg-[#2D6A4F]/10 px-4 py-3 text-xs font-medium text-[#2D6A4F] dark:border-[#6EE7B7]/35 dark:bg-[#6EE7B7]/10 dark:text-[#6EE7B7]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {/* Inline Add / Edit Form */}
      {formOpen && (
        <form
          onSubmit={handleSubmit}
          className="space-y-4 rounded-xl border border-[#C9A227]/50 bg-white p-5 sm:p-6 dark:border-[#D4B13E]/40 dark:bg-[#222222]"
        >
          <div className="flex items-center justify-between gap-2 border-b border-[#E6E3DC] pb-3 dark:border-[#383838]">
            <h3 className="font-display text-lg font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
              {editingId ? 'Edit Address' : 'New Shipping Address'}
            </h3>
            <button
              type="button"
              onClick={closeForm}
              aria-label="Close address form"
              className="rounded-full p-1.5 text-[#74706A] hover:bg-[#EFECE6] hover:text-[#1E1E1E] dark:text-[#AAA69E] dark:hover:bg-[#2A2A2A] dark:hover:text-[#F5F3EF]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Label Pill Selector */}
          <div>
            <span className={labelClasses}>Address Label</span>
            <div className="flex flex-wrap gap-2">
              {LABELS.map((lbl) => {
                const active = form.label === lbl;
                return (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setForm({ ...form, label: lbl })}
                    className={`rounded-full border px-4 py-1.5 text-xs font-semibold tracking-wide transition-colors ${
                      active
                        ? 'border-[#C9A227] bg-[#171717] text-[#F5F3EF] dark:bg-[#C9A227] dark:text-[#1E1E1E]'
                        : 'border-[#E6E3DC] bg-[#F8F7F4] text-[#1E1E1E] hover:border-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:hover:border-[#D4B13E]'
                    }`}
                  >
                    {lbl}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="min-w-0">
              <label htmlFor="addr-name" className={labelClasses}>
                Full Name *
              </label>
              <input
                id="addr-name"
                type="text"
                required
                maxLength={100}
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                className={inputClasses}
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="addr-phone" className={labelClasses}>
                Phone Number *
              </label>
              <input
                id="addr-phone"
                type="tel"
                required
                pattern="[+]?[0-9][0-9\s-]{7,14}"
                placeholder="+919876543210"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className={`${inputClasses} tabular-nums`}
              />
            </div>
          </div>

          <div className="min-w-0">
            <label htmlFor="addr-line1" className={labelClasses}>
              Address Line 1 *
            </label>
            <input
              id="addr-line1"
              type="text"
              required
              maxLength={200}
              value={form.line1}
              onChange={(e) => setForm({ ...form, line1: e.target.value })}
              className={inputClasses}
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="addr-line2" className={labelClasses}>
              Address Line 2 (Optional)
            </label>
            <input
              id="addr-line2"
              type="text"
              maxLength={200}
              value={form.line2 ?? ''}
              onChange={(e) => setForm({ ...form, line2: e.target.value })}
              className={inputClasses}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="min-w-0">
              <label htmlFor="addr-city" className={labelClasses}>
                City *
              </label>
              <input
                id="addr-city"
                type="text"
                required
                maxLength={80}
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className={inputClasses}
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="addr-state" className={labelClasses}>
                State *
              </label>
              <input
                id="addr-state"
                type="text"
                required
                maxLength={80}
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className={inputClasses}
              />
            </div>
            <div className="min-w-0">
              <label htmlFor="addr-pin" className={labelClasses}>
                PIN Code (6 digits) *
              </label>
              <input
                id="addr-pin"
                type="text"
                required
                pattern="[1-9][0-9]{5}"
                maxLength={6}
                placeholder="411001"
                value={form.postalCode}
                onChange={(e) =>
                  setForm({ ...form, postalCode: e.target.value })
                }
                className={`${inputClasses} tabular-nums`}
              />
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs font-medium text-[#1E1E1E] dark:text-[#F5F3EF]">
            <input
              type="checkbox"
              checked={Boolean(form.isDefault)}
              onChange={(e) =>
                setForm({ ...form, isDefault: e.target.checked })
              }
              className="h-4 w-4 rounded border-[#E6E3DC] accent-[#C9A227]"
            />
            Set as default shipping address
          </label>

          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={closeForm}
              className="rounded-lg border border-[#E6E3DC] px-5 py-2.5 text-xs font-semibold tracking-wide text-[#1E1E1E] transition-colors hover:border-[#1E1E1E] dark:border-[#383838] dark:text-[#F5F3EF] dark:hover:border-[#C9A227]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-[#1E1E1E] px-6 py-2.5 text-xs font-semibold uppercase tracking-[0.08em] text-[#F8F7F4] transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-[#F5F3EF] dark:text-[#171717]"
            >
              {submitting
                ? 'Saving…'
                : editingId
                  ? 'Update Address'
                  : 'Save Address'}
            </button>
          </div>
        </form>
      )}

      {/* Address Cards Grid */}
      {addresses.length === 0 ? (
        <div className="rounded-xl border border-[#E6E3DC] bg-white px-6 py-12 text-center dark:border-[#383838] dark:bg-[#222222]">
          <MapPin className="mx-auto h-8 w-8 text-[#74706A] dark:text-[#AAA69E]" />
          <p className="mt-3 font-display text-lg font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
            No saved addresses yet
          </p>
          <p className="mt-1 text-xs text-[#74706A] dark:text-[#AAA69E]">
            Add a delivery address to auto-fill checkout in one click.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {addresses.map((addr) => {
            const busy = busyId === addr.id;
            const confirmingDelete = confirmDeleteId === addr.id;
            return (
              <article
                key={addr.id}
                className={`flex min-w-0 flex-col justify-between gap-4 rounded-xl border bg-white p-5 dark:bg-[#222222] ${
                  addr.isDefault
                    ? 'border-[#C9A227] dark:border-[#D4B13E]'
                    : 'border-[#E6E3DC] dark:border-[#383838]'
                }`}
              >
                <div className="space-y-1.5 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-sm bg-[#EFECE6] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#1E1E1E] dark:bg-[#2A2A2A] dark:text-[#F5F3EF]">
                        {addr.label}
                      </span>
                      {addr.isDefault && (
                        <span className="rounded-sm border border-[#C9A227]/40 bg-[#C9A227]/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-[#9A6700] dark:border-[#D4B13E]/40 dark:text-[#D4B13E]">
                          Default
                        </span>
                      )}
                    </div>
                  </div>

                  <p className="pt-1 font-semibold text-[#1E1E1E] dark:text-[#F5F3EF]">
                    {addr.fullName}
                  </p>
                  <p className="text-xs leading-relaxed text-[#74706A] dark:text-[#AAA69E]">
                    {addr.line1}
                    {addr.line2 ? `, ${addr.line2}` : ''}
                  </p>
                  <p className="text-xs text-[#74706A] tabular-nums dark:text-[#AAA69E]">
                    {addr.city}, {addr.state} — {addr.postalCode}
                  </p>
                  <p className="text-xs text-[#74706A] tabular-nums dark:text-[#AAA69E]">
                    {addr.phone}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E3DC] pt-3 dark:border-[#383838]">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => openEdit(addr)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E1E1E] transition-colors hover:text-[#C9A227] disabled:opacity-40 dark:text-[#F5F3EF] dark:hover:text-[#D4B13E]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    {!addr.isDefault && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleSetDefault(addr.id)}
                        className="text-xs font-semibold text-[#74706A] underline underline-offset-4 transition-colors hover:text-[#1E1E1E] disabled:opacity-40 dark:text-[#AAA69E] dark:hover:text-[#F5F3EF]"
                      >
                        Set as Default
                      </button>
                    )}
                  </div>

                  {confirmingDelete ? (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleDelete(addr.id)}
                        className="rounded-sm bg-[#B42318] px-2.5 py-1 text-[11px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                      >
                        {busy ? 'Removing…' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="text-[11px] font-semibold text-[#74706A] hover:text-[#1E1E1E] dark:text-[#AAA69E] dark:hover:text-[#F5F3EF]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmDeleteId(addr.id)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#74706A] transition-colors hover:text-[#B42318] disabled:opacity-40 dark:text-[#AAA69E] dark:hover:text-[#F87171]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
