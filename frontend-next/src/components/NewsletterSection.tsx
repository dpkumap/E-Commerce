'use client';

import { useState, type FormEvent } from 'react';

export function NewsletterSection() {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitted(true);
    setEmail('');
  };

  return (
    <section className="mx-auto my-16 max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="rounded-3xl bg-gradient-to-br from-[#F0F0F0] via-white to-[#FFF7CC] px-6 py-12 text-center shadow-sm sm:px-12">
        <h2 className="text-2xl font-bold tracking-tight text-[#333333] sm:text-3xl">
          Get Exclusive Offers on Your Inbox
        </h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-neutral-600">
          Subscribe to stay updated on fresh CrownMode drops and seasonal deals.
        </p>

        {submitted ? (
          <p className="mt-6 inline-flex rounded-full bg-emerald-50 px-5 py-2.5 text-sm font-medium text-emerald-700">
            Thanks for subscribing! Watch your inbox for our latest drops.
          </p>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="mx-auto mt-6 flex max-w-md flex-col gap-3 sm:flex-row"
          >
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email address"
              aria-label="Email address"
              className="flex-1 rounded-full border border-neutral-300 bg-white px-5 py-3 text-sm text-[#333333] outline-none focus:border-[#333333]"
            />
            <button
              type="submit"
              className="rounded-full bg-[#333333] px-7 py-3 text-sm font-semibold text-[#FFD700] transition hover:bg-black"
            >
              Subscribe
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
