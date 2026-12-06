import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, Lock, LogIn, Moon, RefreshCw, ShieldCheck, Sun } from 'lucide-react';
import { useFirebase } from '../contexts/FirebaseContext';
import { guardDigitsKeyDown, sanitizeDigitsOnly } from '../lib/inputSanitizers';

interface AdminLoginPageProps {
  onNavigate: (path: string) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
}

interface MathChallenge {
  expression: string;
  answer: number;
}

const MAX_ATTEMPTS_BEFORE_COOLDOWN = 3;
const COOLDOWN_DURATION_SECONDS = 15;
const VERIFICATION_TTL_MS = 120_000;

function randomInt(min: number, max: number): number {
  const span = max - min + 1;
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return min + (arr[0] % span);
  }
  return min + Math.floor(Math.random() * span);
}

function generateMathChallenge(): MathChallenge {
  const variant = randomInt(0, 2);
  if (variant === 0) {
    const a = randomInt(3, 9);
    const b = randomInt(3, 9);
    const c = randomInt(2, 15);
    return {
      expression: `(${a} × ${b}) + ${c} = ?`,
      answer: a * b + c
    };
  }
  if (variant === 1) {
    const a = randomInt(4, 9);
    const b = randomInt(4, 9);
    const product = a * b;
    const c = randomInt(2, Math.min(14, product - 2));
    return {
      expression: `(${a} × ${b}) − ${c} = ?`,
      answer: product - c
    };
  }
  const a = randomInt(2, 9);
  const b = randomInt(2, 9);
  const c = randomInt(2, 5);
  return {
    expression: `(${a} + ${b}) × ${c} = ?`,
    answer: (a + b) * c
  };
}

export function AdminLoginPage({ onNavigate, theme, onToggleTheme }: AdminLoginPageProps) {
  const { authReady, isVerifiedOwner, authError, signingIn, signInWithGoogle, clearAuthError } =
    useFirebase();

  const [challenge, setChallenge] = useState<MathChallenge>(() => generateMathChallenge());
  const [answerInput, setAnswerInput] = useState('');
  const [honeypot, setHoneypot] = useState('');
  const [challengeError, setChallengeError] = useState('');
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [humanVerified, setHumanVerified] = useState(false);

  const expiryTimerRef = useRef<number | null>(null);

  const clearExpiryTimer = useCallback(() => {
    if (expiryTimerRef.current !== null) {
      window.clearTimeout(expiryTimerRef.current);
      expiryTimerRef.current = null;
    }
  }, []);

  const refreshChallenge = useCallback(
    (clearErrors = true) => {
      setChallenge(generateMathChallenge());
      setAnswerInput('');
      if (clearErrors) {
        setChallengeError('');
      }
    },
    []
  );

  useEffect(() => {
    if (authReady && isVerifiedOwner) {
      onNavigate('/admin');
    }
  }, [authReady, isVerifiedOwner, onNavigate]);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const id = window.setInterval(() => {
      setCooldownSeconds((prev) => {
        if (prev <= 1) {
          setChallengeError('');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [cooldownSeconds]);

  useEffect(() => {
    return () => clearExpiryTimer();
  }, [clearExpiryTimer]);

  const handleVerifyChallenge = (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();

    if (cooldownSeconds > 0) return;

    // Bot honeypot trap: reset silently with cooldown
    if (honeypot.trim().length > 0) {
      setHoneypot('');
      setFailedAttempts(0);
      setCooldownSeconds(COOLDOWN_DURATION_SECONDS);
      setChallengeError(`Too many attempts. Wait ${COOLDOWN_DURATION_SECONDS}s.`);
      refreshChallenge(false);
      return;
    }

    const parsed = Number.parseInt(answerInput.trim(), 10);
    if (!Number.isFinite(parsed) || String(parsed) !== answerInput.trim() || parsed !== challenge.answer) {
      const nextFails = failedAttempts + 1;
      refreshChallenge(false);

      if (nextFails >= MAX_ATTEMPTS_BEFORE_COOLDOWN) {
        setFailedAttempts(0);
        setCooldownSeconds(COOLDOWN_DURATION_SECONDS);
        setChallengeError(`Incorrect answer. Wait ${COOLDOWN_DURATION_SECONDS}s before retrying.`);
      } else {
        setFailedAttempts(nextFails);
        const remaining = MAX_ATTEMPTS_BEFORE_COOLDOWN - nextFails;
        setChallengeError(
          `Incorrect answer. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} left.`
        );
      }
      return;
    }

    setFailedAttempts(0);
    setChallengeError('');
    setHumanVerified(true);

    clearExpiryTimer();
    expiryTimerRef.current = window.setTimeout(() => {
      setHumanVerified(false);
      refreshChallenge(false);
      setChallengeError('Verification expired. Solve the expression again.');
    }, VERIFICATION_TTL_MS);
  };

  const handleSignIn = async () => {
    if (!humanVerified) return;
    clearAuthError();
    const ok = await signInWithGoogle();
    if (ok) {
      clearExpiryTimer();
      onNavigate('/admin');
    } else {
      clearExpiryTimer();
      setHumanVerified(false);
      refreshChallenge(false);
    }
  };

  const activeError = authError || challengeError;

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
        <div className="admin-panel max-w-[380px] w-full p-7 text-center relative overflow-hidden">
          <div className="mx-auto w-11 h-11 mb-4 flex items-center justify-center border border-dotted border-[var(--border-strong)] text-[var(--accent)]">
            <Lock className="w-4 h-4" aria-hidden="true" />
          </div>

          <h1
            className="text-xl font-bold tracking-tight mb-5"
            style={{ fontFamily: 'var(--font-display, var(--font-mono))' }}
          >
            Admin Sign In
          </h1>

          {activeError && (
            <div
              role="alert"
              className="mb-5 p-3 border border-dotted border-red-500/80 text-red-400 text-xs leading-relaxed text-left"
            >
              {activeError}
            </div>
          )}

          {!authReady ? (
            <div className="py-3 text-xs tracking-widest text-[var(--text-muted)] uppercase">
              CHECKING SESSION...
            </div>
          ) : !humanVerified ? (
            <form onSubmit={handleVerifyChallenge} autoComplete="off" className="space-y-4 text-left">
              {/* Hidden bot honeypot */}
              <input
                type="text"
                name="website_url"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
                tabIndex={-1}
                aria-hidden="true"
                autoComplete="off"
                className="absolute left-[-9999px] w-px h-px opacity-0 pointer-events-none"
              />

              <div className="admin-subcard p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] tracking-[0.12em] uppercase text-[var(--text-muted)]">
                    BOT CHECK
                  </span>
                  <button
                    type="button"
                    disabled={cooldownSeconds > 0}
                    onClick={() => refreshChallenge(true)}
                    aria-label="New math question"
                    className="inline-flex items-center gap-1 text-[11px] text-[var(--accent)] hover:opacity-80 disabled:opacity-40 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>NEW</span>
                  </button>
                </div>

                <div
                  className="py-2 text-center text-base font-bold tracking-[0.06em] border border-dotted border-[var(--border)] bg-[var(--surface)] tabular-nums"
                  aria-live="polite"
                >
                  {challenge.expression}
                </div>

                <div>
                  <label htmlFor="admin-math-answer" className="admin-label">
                    Answer
                  </label>
                  <input
                    id="admin-math-answer"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={4}
                    autoComplete="off"
                    disabled={cooldownSeconds > 0}
                    value={answerInput}
                    onKeyDown={guardDigitsKeyDown}
                    onChange={(e) => {
                      setAnswerInput(sanitizeDigitsOnly(e.target.value, 4));
                      if (challengeError) setChallengeError('');
                    }}
                    placeholder={
                      cooldownSeconds > 0 ? `Wait ${cooldownSeconds}s...` : 'Numbers only (0-9)'
                    }
                    className="admin-input text-center tabular-nums"
                    required
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={cooldownSeconds > 0 || !answerInput.trim()}
                className="w-full min-h-[44px] px-5 py-3 flex items-center justify-center gap-2 text-xs font-bold tracking-[0.1em] uppercase transition-colors cursor-pointer disabled:opacity-40 whitespace-nowrap tabular-nums"
                style={{
                  backgroundColor: 'var(--accent-fill, var(--accent))',
                  color: 'var(--accent-fg, #0a0a0a)',
                  border: '1px solid var(--accent-fill, var(--accent))'
                }}
              >
                <span>
                  {cooldownSeconds > 0
                    ? `[ WAIT ${cooldownSeconds}S ]`
                    : '[ VERIFY & CONTINUE ]'}
                </span>
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="admin-subcard px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[var(--accent)]">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Verified</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    clearExpiryTimer();
                    setHumanVerified(false);
                    refreshChallenge(true);
                  }}
                  className="text-[11px] text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                >
                  [ RESET ]
                </button>
              </div>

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
                <span>{signingIn ? '[ VERIFYING... ]' : '[ SIGN IN WITH GOOGLE ]'}</span>
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
