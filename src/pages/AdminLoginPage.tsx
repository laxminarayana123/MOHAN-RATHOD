import React, { useEffect } from 'react';
import { ShieldCheck, ArrowLeft, LogIn, Sun, Moon } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { OWNER_EMAIL } from '../types/portfolio';

interface AdminLoginPageProps {
  onNavigate: (path: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

export function AdminLoginPage({ onNavigate, theme, onToggleTheme }: AdminLoginPageProps) {
  const { authReady, isVerifiedOwner, authError, signingIn, signInWithGoogle, clearAuthError } =
    useFirebase();

  useEffect(() => {
    if (authReady && isVerifiedOwner) {
      onNavigate('/admin');
    }
  }, [authReady, isVerifiedOwner, onNavigate]);

  const handleSignIn = async () => {
    clearAuthError();
    const ok = await signInWithGoogle();
    if (ok) {
      onNavigate('/admin');
    }
  };

  return (
    <div className="admin-shell flex flex-col">
      <header className="admin-header">
        <div className="mx-auto flex max-w-[1260px] items-center justify-between gap-4 px-5 h-[56px]">
          <button
            type="button"
            onClick={() => onNavigate('/')}
            className="inline-flex items-center gap-2 text-xs tracking-widest uppercase hover:text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>[ BACK TO PORTFOLIO ]</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            className="inline-flex items-center gap-2 px-3 py-1.5 text-xs border border-dotted border-[var(--border-strong)] hover:border-[var(--accent)] hover:text-[var(--accent)] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theme === 'light' ? (
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{theme === 'light' ? 'LIGHT' : 'DARK'}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="admin-panel max-w-[480px] w-full p-7 relative">
          <div className="flex items-center gap-2 text-xs tracking-[0.14em] uppercase text-[var(--accent)] mb-3">
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>OWNER ACCESS GATE</span>
          </div>

          <h1
            className="text-2xl font-bold tracking-tight mb-2"
            style={{ fontFamily: 'var(--font-display, var(--font-mono))' }}
          >
            Portfolio Admin Sign In
          </h1>

          <p className="text-sm text-[var(--text-muted)] leading-relaxed mb-6">
            Private workspace for managing published profile copy, portrait photo, skills,
            projects, timeline, and résumé drafts. Public registration is disabled.
          </p>

          <div className="admin-subcard p-4 mb-6 text-xs space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[var(--text-muted)]">AUTHORIZED OWNER</span>
              <span className="font-semibold truncate">{OWNER_EMAIL}</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[var(--text-muted)]">AUTH PROVIDER</span>
              <span>Google Sign-In (2FA Protected)</span>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[var(--text-muted)]">DRAFT ISOLATION</span>
              <span>Enforced by Firestore Rules</span>
            </div>
          </div>

          {authError && (
            <div
              role="alert"
              className="mb-5 p-3 border border-dotted border-red-500/80 text-red-400 text-xs leading-relaxed"
            >
              {authError}
            </div>
          )}

          {!authReady ? (
            <div className="py-3 text-xs tracking-widest text-[var(--text-muted)] uppercase">
              CHECKING SESSION...
            </div>
          ) : (
            <button
              type="button"
              disabled={signingIn}
              onClick={handleSignIn}
              className="w-full min-h-[44px] px-5 py-3 flex items-center justify-center gap-2.5 text-xs font-bold tracking-[0.1em] uppercase transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
              style={{
                backgroundColor: 'var(--accent-fill, var(--accent))',
                color: 'var(--accent-fg, #0a0a0a)',
                border: '1px solid var(--accent-fill, var(--accent))'
              }}
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              <span>{signingIn ? '[ VERIFYING OWNER... ]' : '[ SIGN IN WITH GOOGLE ]'}</span>
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
