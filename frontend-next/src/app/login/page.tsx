'use client';

import Image from 'next/image';
import { Crown, Eye, EyeOff } from 'lucide-react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useState, type FormEvent } from 'react';
import { GoogleSignInButton } from '@/components/GoogleSignInButton';
import { useAuth } from '@/context/AuthContext';
import { ApiError } from '@/lib/api';

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get('next');
  const safeNext =
    nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//')
      ? nextPath
      : '/';

  const { login, loginWithGoogle, signup } = useAuth();
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleCredential = useCallback(
    async (credential: string) => {
      setSubmitting(true);
      setError(null);
      try {
        await loginWithGoogle(credential);
        router.push(safeNext);
      } catch (err) {
        setError(
          err instanceof ApiError
            ? err.message
            : 'Google Sign-In failed. Please try again.',
        );
      } finally {
        setSubmitting(false);
      }
    },
    [loginWithGoogle, router, safeNext],
  );

  const handleGoogleError = useCallback((message: string) => {
    setError(message);
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
      } else {
        await signup(name.trim(), email.trim(), password);
      }
      router.push(safeNext);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Authentication failed. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-12 lg:py-14">
      <div className="grid w-full overflow-hidden rounded-xl border border-[#E6E3DC] bg-white lg:grid-cols-12 dark:border-[#383838] dark:bg-[#222222]">
        {/* Left Editorial Brand Panel */}
        <div className="relative flex flex-col justify-between gap-10 overflow-hidden bg-[#171717] p-8 text-[#F5F3EF] sm:p-10 lg:col-span-6 lg:min-h-[600px] lg:p-12">
          <Image
            src="/images/mens_editorial_portrait.jpg"
            alt="CrownMode contemporary Indian tailoring editorial"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-cover object-top opacity-85"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[#171717]/65"
          />

          <div className="relative z-10 flex items-center gap-2.5">
            <Crown className="h-5 w-5 text-[#C9A227]" />
            <span className="font-display text-lg font-semibold tracking-tight text-[#F5F3EF]">
              CROWNMODE
            </span>
          </div>

          <div className="relative z-10 flex max-w-md flex-col gap-4">
            <span className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#D4B13E]">
              CrownMode Atelier
            </span>
            <h1 className="font-display text-3xl font-semibold leading-tight tracking-tight text-[#F5F3EF] sm:text-4xl lg:text-[42px]">
              Tailored for modern Indian wardrobes.
            </h1>
            <p className="text-sm leading-relaxed text-[#F5F3EF]/85 sm:text-[15px]">
              Sign in to sync your guest shopping bag, track verified Razorpay
              orders, and continue your AI Stylist sessions.
            </p>
          </div>

          <div className="relative z-10 border-t border-[#F5F3EF]/20 pt-5 text-xs text-[#F5F3EF]/80">
            Contemporary apparel for Men, Women &amp; Kids · INR (₹) pricing
          </div>
        </div>

        {/* Right Auth Form Panel */}
        <div className="flex flex-col justify-center p-6 sm:p-10 lg:col-span-6 lg:p-12">
          <div className="mx-auto flex w-full max-w-md flex-col gap-6">
            {/* Login / Sign Up Tabs */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 rounded-lg border border-[#E6E3DC] bg-[#EFECE6] p-1 dark:border-[#383838] dark:bg-[#2A2A2A]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`rounded-md px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] transition-colors ${
                  mode === 'login'
                    ? 'bg-white text-[#1E1E1E] dark:bg-[#171717] dark:text-[#F5F3EF]'
                    : 'text-[#74706A] hover:text-[#1E1E1E] dark:text-[#AAA69E] dark:hover:text-[#F5F3EF]'
                }`}
              >
                Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className={`rounded-md px-4 py-2 text-xs font-semibold uppercase tracking-[0.1em] transition-colors ${
                  mode === 'signup'
                    ? 'bg-white text-[#1E1E1E] dark:bg-[#171717] dark:text-[#F5F3EF]'
                    : 'text-[#74706A] hover:text-[#1E1E1E] dark:text-[#AAA69E] dark:hover:text-[#F5F3EF]'
                }`}
              >
                Sign Up
              </button>
            </div>

            <div className="flex flex-col gap-1">
              <h2 className="font-display text-2xl font-semibold text-[#1E1E1E] sm:text-[28px] dark:text-[#F5F3EF]">
                {mode === 'login' ? 'Welcome back' : 'Create account'}
              </h2>
              <p className="text-sm text-[#74706A] dark:text-[#AAA69E]">
                {mode === 'login'
                  ? 'Sign in to sync your cart and track orders.'
                  : 'Join CrownMode for faster checkout and order tracking.'}
              </p>
            </div>

            {error && (
              <div className="rounded-lg border border-[#B42318]/30 bg-[#B42318]/5 px-4 py-3 text-xs font-medium leading-relaxed text-[#B42318] dark:border-[#F87171]/35 dark:bg-[#F87171]/10 dark:text-[#FCA5A5]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'signup' && (
                <div>
                  <label
                    htmlFor="auth-fullname"
                    className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#1E1E1E] dark:text-[#F5F3EF]"
                  >
                    Full Name
                  </label>
                  <input
                    id="auth-fullname"
                    type="text"
                    required
                    minLength={2}
                    maxLength={80}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-4 py-2.5 text-sm text-[#1E1E1E] placeholder:text-[#74706A] outline-none transition-colors focus:border-[#C9A227] focus:ring-1 focus:ring-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:placeholder:text-[#AAA69E] dark:focus:border-[#D4B13E]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#1E1E1E] dark:text-[#F5F3EF]"
                >
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] px-4 py-2.5 text-sm text-[#1E1E1E] placeholder:text-[#74706A] outline-none transition-colors focus:border-[#C9A227] focus:ring-1 focus:ring-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:placeholder:text-[#AAA69E] dark:focus:border-[#D4B13E]"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.1em] text-[#1E1E1E] dark:text-[#F5F3EF]"
                >
                  Password
                </label>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={mode === 'signup' ? 8 : 1}
                    maxLength={72}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'signup' ? 'At least 8 characters' : 'Your password'
                    }
                    className="w-full rounded-lg border border-[#E6E3DC] bg-[#F8F7F4] py-2.5 pl-4 pr-11 text-sm text-[#1E1E1E] placeholder:text-[#74706A] outline-none transition-colors focus:border-[#C9A227] focus:ring-1 focus:ring-[#C9A227] dark:border-[#383838] dark:bg-[#171717] dark:text-[#F5F3EF] dark:placeholder:text-[#AAA69E] dark:focus:border-[#D4B13E]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#74706A] transition-colors hover:text-[#1E1E1E] dark:text-[#AAA69E] dark:hover:text-[#F5F3EF]"
                  >
                    {showPassword ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="mt-2 w-full rounded-lg bg-[#1E1E1E] py-3 text-sm font-semibold tracking-wide text-[#F8F7F4] transition-opacity hover:opacity-90 disabled:opacity-50 dark:bg-[#F5F3EF] dark:text-[#171717]"
              >
                {submitting
                  ? 'Please wait…'
                  : mode === 'login'
                    ? 'Sign In'
                    : 'Create Account'}
              </button>
            </form>

            <GoogleSignInButton
              mode={mode}
              disabled={submitting}
              onCredential={(credential) => void handleGoogleCredential(credential)}
              onError={handleGoogleError}
            />

            <p className="text-center text-xs text-[#74706A] dark:text-[#AAA69E]">
              {mode === 'login' ? (
                <>
                  New to CrownMode?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('signup');
                      setError(null);
                    }}
                    className="font-semibold text-[#1E1E1E] underline underline-offset-4 transition-colors hover:text-[#C9A227] dark:text-[#F5F3EF] dark:hover:text-[#D4B13E]"
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                    }}
                    className="font-semibold text-[#1E1E1E] underline underline-offset-4 transition-colors hover:text-[#C9A227] dark:text-[#F5F3EF] dark:hover:text-[#D4B13E]"
                  >
                    Login here
                  </button>
                </>
              )}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1440px] px-4 py-14 sm:px-6 lg:px-12">
          <div className="h-[520px] animate-pulse rounded-xl border border-[#E6E3DC] bg-[#EFECE6] dark:border-[#383838] dark:bg-[#222222]" />
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
