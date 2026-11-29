import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, KeyRound, Loader2, Mail } from 'lucide-react';
import {
  mapAuthError,
  registerWithEmail,
  resendVerification,
  resetPasswordEmail,
  signInWithEmail,
  signInWithGoogle,
} from '../services/firebase';
import type { User } from 'firebase/auth';

interface AuthScreenProps {
  onBack: () => void;
  onAuthenticated: (user: User) => void;
  unverifiedUser: User | null;
  onRefreshSession: () => Promise<void>;
}

export function AuthScreen({
  onBack,
  onAuthenticated,
  unverifiedUser,
  onRefreshSession,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'reset'>('signin');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [showConsoleHint, setShowConsoleHint] = useState(false);

  const validateEmail = (val: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val.trim());

  const handleGoogleSignIn = async () => {
    setError(null);
    setInfoMessage(null);
    setShowConsoleHint(false);
    setLoading(true);
    try {
      const user = await signInWithGoogle();
      onAuthenticated(user);
    } catch (err) {
      const mapped = mapAuthError(err);
      setError(mapped.message);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);
    setShowConsoleHint(false);

    if (!validateEmail(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'reset') {
      setLoading(true);
      try {
        await resetPasswordEmail(email);
        setInfoMessage('Password reset instructions have been sent to your email address.');
      } catch (err) {
        const mapped = mapAuthError(err);
        setError(mapped.message);
        if (mapped.isProviderDisabled) setShowConsoleHint(true);
      } finally {
        setLoading(false);
      }
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup' && displayName.trim().length < 2) {
      setError('Please enter your name (at least 2 characters).');
      return;
    }

    setLoading(true);
    try {
      const user =
        mode === 'signup'
          ? await registerWithEmail(displayName, email, password)
          : await signInWithEmail(email, password);
      onAuthenticated(user);
    } catch (err) {
      const mapped = mapAuthError(err);
      setError(mapped.message);
      if (mapped.isProviderDisabled) setShowConsoleHint(true);
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedUser) return;
    setLoading(true);
    setError(null);
    try {
      await resendVerification(unverifiedUser);
      setInfoMessage('Verification email sent. Check your inbox, then click "I Verified My Email".');
    } catch (err) {
      setError(mapAuthError(err).message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative z-10 flex min-h-screen flex-col justify-center px-4 py-12">
      <div className="mx-auto w-full max-w-md">
        <button
          type="button"
          onClick={onBack}
          className="mb-6 inline-flex items-center gap-2 text-sm text-[#C7C1B5] transition-colors hover:text-[#F2D785]"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to KALAM AI</span>
        </button>

        <div className="kalam-glass rounded-2xl p-6 shadow-2xl sm:p-8">
          <div className="text-center">
            <p className="font-display text-3xl font-semibold tracking-wide text-[#F2D785]">
              KALAM AI
            </p>
            <h1 className="mt-2 text-2xl font-semibold text-[#F5F0E6]">
              {unverifiedUser
                ? 'Verify Your Email'
                : mode === 'signin'
                  ? 'Welcome Back'
                  : mode === 'signup'
                    ? 'Create Citizen Account'
                    : 'Reset Your Password'}
            </h1>
            <p className="mt-1.5 text-sm text-[#A7A298]">
              {unverifiedUser
                ? 'Verification protects your private citizen conversations.'
                : 'Sign in securely to access your multilingual voice assistant.'}
            </p>
          </div>

          {unverifiedUser ? (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border border-[#D4AF37]/30 bg-[#14151C] p-4 text-sm text-[#D8D3C8]">
                A verification email was sent to{' '}
                <span className="font-medium text-[#F2D785]">{unverifiedUser.email}</span>. Please open the link in your inbox before continuing.
              </div>
              {error && (
                <div role="alert" className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-sm text-red-200">
                  {error}
                </div>
              )}
              {infoMessage && (
                <div role="status" className="rounded-xl border border-emerald-500/35 bg-emerald-950/35 p-3 text-sm text-emerald-200">
                  {infoMessage}
                </div>
              )}
              <button
                type="button"
                onClick={onRefreshSession}
                disabled={loading}
                className="w-full rounded-lg bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#060608] transition-colors hover:bg-[#E8C975]"
              >
                I Verified My Email
              </button>
              <button
                type="button"
                onClick={handleResendVerification}
                disabled={loading}
                className="w-full rounded-lg border border-[#D4AF37]/35 px-4 py-2.5 text-sm font-medium text-[#F2D785] transition-colors hover:bg-[#14151C]"
              >
                Resend Verification Email
              </button>
            </div>
          ) : (
            <>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={loading}
                className="mt-6 flex w-full items-center justify-center gap-3 rounded-lg bg-[#D4AF37] px-4 py-2.5 text-sm font-semibold text-[#060608] transition-colors hover:bg-[#E8C975] disabled:opacity-60"
              >
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.17v2.92h5.27c-.23 1.24-.92 2.29-1.97 2.99v2.48h3.18c1.86-1.71 2.69-4.24 2.69-7.17 0-.41-.04-.82-.11-1.22z"
                    />
                    <path
                      fill="currentColor"
                      d="M12.18 22c2.67 0 4.91-.88 6.55-2.39l-3.18-2.48c-.88.59-2.01.95-3.37.95-2.59 0-4.79-1.75-5.58-4.1H3.31v2.56C4.94 19.78 8.31 22 12.18 22z"
                    />
                    <path
                      fill="currentColor"
                      d="M6.6 13.98a5.88 5.88 0 0 1 0-3.96V7.46H3.31a9.82 9.82 0 0 0 0 9.08l3.29-2.56z"
                    />
                    <path
                      fill="currentColor"
                      d="M12.18 5.92c1.45 0 2.75.5 3.78 1.48l2.83-2.83C17.09 2.98 14.85 2 12.18 2 8.31 2 4.94 4.22 3.31 7.46l3.29 2.56c.79-2.35 2.99-4.1 5.58-4.1z"
                    />
                  </svg>
                )}
                <span>Continue with Google</span>
              </button>

              <div className="my-6 flex items-center gap-3 text-xs text-[#A7A298]">
                <span className="h-px flex-1 bg-white/10" />
                <span>or use email</span>
                <span className="h-px flex-1 bg-white/10" />
              </div>

              <div className="mb-4 flex rounded-lg border border-white/10 bg-[#0A0B0F] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError(null);
                    setInfoMessage(null);
                  }}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                    mode === 'signin' ? 'bg-[#1D1F29] text-[#F2D785]' : 'text-[#A7A298] hover:text-[#F5F0E6]'
                  }`}
                >
                  Email Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError(null);
                    setInfoMessage(null);
                  }}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                    mode === 'signup' ? 'bg-[#1D1F29] text-[#F2D785]' : 'text-[#A7A298] hover:text-[#F5F0E6]'
                  }`}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                {mode === 'signup' && (
                  <div>
                    <label htmlFor="auth-name" className="block text-xs font-medium text-[#C7C1B5]">
                      Full Name
                    </label>
                    <input
                      id="auth-name"
                      type="text"
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Your name"
                      className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0A0B0F] px-3.5 py-2.5 text-sm text-[#F5F0E6] placeholder:text-[#6B675E] focus:border-[#D4AF37]"
                      required
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="auth-email" className="block text-xs font-medium text-[#C7C1B5]">
                    Email Address
                  </label>
                  <div className="relative mt-1.5">
                    <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#8C867A]" />
                    <input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="citizen@example.com"
                      autoComplete="email"
                      className="w-full rounded-lg border border-white/15 bg-[#0A0B0F] py-2.5 pl-10 pr-3.5 text-sm text-[#F5F0E6] placeholder:text-[#6B675E] focus:border-[#D4AF37]"
                      required
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div>
                    <label htmlFor="auth-password" className="block text-xs font-medium text-[#C7C1B5]">
                      Password
                    </label>
                    <div className="relative mt-1.5">
                      <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#8C867A]" />
                      <input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="At least 6 characters"
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        className="w-full rounded-lg border border-white/15 bg-[#0A0B0F] py-2.5 pl-10 pr-10 text-sm text-[#F5F0E6] placeholder:text-[#6B675E] focus:border-[#D4AF37]"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-2 rounded p-1 text-[#A7A298] hover:text-[#F2D785]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>
                )}

                {error && (
                  <div role="alert" className="rounded-xl border border-red-500/40 bg-red-950/40 p-3 text-xs leading-relaxed text-red-200">
                    {error}
                    {showConsoleHint && (
                      <p className="mt-2 text-[11px] text-amber-200/90">
                        Setup note: Google Sign-In is ready immediately. To also enable Email/Password sign-in, open Firebase Console &rarr; Authentication &rarr; Sign-in method &rarr; Enable Email/Password.
                      </p>
                    )}
                  </div>
                )}

                {infoMessage && (
                  <div role="status" className="rounded-xl border border-emerald-500/35 bg-emerald-950/35 p-3 text-xs text-emerald-200">
                    {infoMessage}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#D4AF37]/45 bg-[#15130C] px-4 py-2.5 text-sm font-semibold text-[#F2D785] transition-colors hover:border-[#E8C975] hover:bg-[#1E1A0E] disabled:opacity-60"
                >
                  {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {mode === 'signin'
                      ? 'Sign In with Email'
                      : mode === 'signup'
                        ? 'Create Account'
                        : 'Send Reset Link'}
                  </span>
                </button>

                <div className="flex items-center justify-between pt-1 text-xs text-[#A7A298]">
                  {mode !== 'reset' ? (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('reset');
                        setError(null);
                        setInfoMessage(null);
                      }}
                      className="hover:text-[#F2D785]"
                    >
                      Forgot password?
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('signin');
                        setError(null);
                      }}
                      className="hover:text-[#F2D785]"
                    >
                      Back to Sign In
                    </button>
                  )}
                  <span>Session encrypted via Firebase Auth</span>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
