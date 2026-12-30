'use client';

import Script from 'next/script';
import { useCallback, useEffect, useRef, useState } from 'react';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleButtonConfiguration {
  type?: 'standard' | 'icon';
  theme?: 'outline' | 'filled_blue' | 'filled_black';
  size?: 'large' | 'medium' | 'small';
  text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
  shape?: 'rectangular' | 'pill' | 'circle' | 'square';
  width?: number;
}

interface GoogleIdApi {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: GoogleButtonConfiguration,
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleIdApi;
      };
    };
  }
}

const GOOGLE_CLIENT_ID = (
  process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? ''
).trim();

export function GoogleSignInButton({
  mode,
  disabled,
  onCredential,
  onError,
}: {
  mode: 'login' | 'signup';
  disabled?: boolean;
  onCredential: (credential: string) => void;
  onError: (message: string) => void;
}) {
  const buttonContainerRef = useRef<HTMLDivElement | null>(null);
  const onCredentialRef = useRef(onCredential);
  const onErrorRef = useRef(onError);
  const [scriptLoaded, setScriptLoaded] = useState(false);

  useEffect(() => {
    onCredentialRef.current = onCredential;
    onErrorRef.current = onError;
  }, [onCredential, onError]);

  const initializeAndRender = useCallback(() => {
    if (!GOOGLE_CLIENT_ID) return;
    const googleId = window.google?.accounts?.id;
    const container = buttonContainerRef.current;
    if (!googleId || !container) return;

    googleId.initialize({
      client_id: GOOGLE_CLIENT_ID,
      auto_select: false,
      cancel_on_tap_outside: true,
      callback: (response) => {
        const credential = response?.credential?.trim();
        if (!credential) {
          onErrorRef.current(
            'Google did not return a sign-in token. Please try again.',
          );
          return;
        }
        onCredentialRef.current(credential);
      },
    });

    container.innerHTML = '';
    const containerWidth = Math.min(
      Math.max(container.clientWidth || 320, 220),
      400,
    );

    googleId.renderButton(container, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      shape: 'pill',
      text: mode === 'signup' ? 'signup_with' : 'signin_with',
      width: containerWidth,
    });
  }, [mode]);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    if (scriptLoaded || window.google?.accounts?.id) {
      initializeAndRender();
    }
  }, [scriptLoaded, initializeAndRender]);

  // Gracefully hide when NEXT_PUBLIC_GOOGLE_CLIENT_ID is unset (CI/local without OAuth).
  if (!GOOGLE_CLIENT_ID) {
    return null;
  }

  return (
    <>
      <Script
        src="https://accounts.google.com/gsi/client"
        strategy="afterInteractive"
        onLoad={() => setScriptLoaded(true)}
        onError={() =>
          onErrorRef.current(
            'Could not load Google Sign-In. Please check your connection or use email and password.',
          )
        }
      />

      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-neutral-200" />
        <span className="text-xs font-medium uppercase tracking-wider text-neutral-400">
          or
        </span>
        <div className="h-px flex-1 bg-neutral-200" />
      </div>

      <div
        className={`flex w-full justify-center ${
          disabled ? 'pointer-events-none opacity-60' : ''
        }`}
      >
        <div ref={buttonContainerRef} className="flex w-full justify-center" />
      </div>
    </>
  );
}
