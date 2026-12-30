'use client';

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
    <div className="mx-auto max-w-md px-4 py-14 sm:py-20">
      <div className="rounded-3xl border border-neutral-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-extrabold tracking-tight text-[#333333]">
          {mode === 'login' ? 'Welcome Back' : 'Create Account'}
        </h1>
        <p className="mt-1 text-sm text-neutral-500">
          {mode === 'login'
            ? 'Sign in to sync your cart and track orders.'
            : 'Join CrownMode for faster checkout and order tracking.'}
        </p>

        {error && (
          <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          {mode === 'signup' && (
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-600">
                Full Name
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm outline-none focus:border-[#333333]"
              />
            </div>
          )}

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-600">
              Email Address
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm outline-none focus:border-[#333333]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-neutral-600">
              Password
            </label>
            <input
              type="password"
              required
              minLength={mode === 'signup' ? 8 : 1}
              maxLength={72}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                mode === 'signup' ? 'At least 8 characters' : 'Your password'
              }
              className="w-full rounded-xl border border-neutral-300 px-4 py-2.5 text-sm outline-none focus:border-[#333333]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 w-full rounded-full bg-[#FFD700] py-3 text-sm font-bold text-[#333333] transition hover:bg-[#333333] hover:text-[#FFD700] disabled:opacity-50"
          >
            {submitting
              ? 'Please wait…'
              : mode === 'login'
                ? 'Login'
                : 'Sign Up'}
          </button>
        </form>

        <GoogleSignInButton
          mode={mode}
          disabled={submitting}
          onCredential={(credential) => void handleGoogleCredential(credential)}
          onError={handleGoogleError}
        />

        <p className="mt-6 text-center text-xs text-neutral-600">
          {mode === 'login' ? (
            <>
              New to CrownMode?{' '}
              <button
                type="button"
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
                className="font-bold text-[#333333] underline"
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
                className="font-bold text-[#333333] underline"
              >
                Login here
              </button>
            </>
          )}
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-20">
          <div className="h-80 animate-pulse rounded-3xl bg-neutral-200" />
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
