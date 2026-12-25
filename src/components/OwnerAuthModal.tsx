import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import { auth, googleProvider, isVerifiedOwner } from '../firebase';

interface OwnerAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  onOwnerAuthenticated: () => void;
}

export const OwnerAuthModal: React.FC<OwnerAuthModalProps> = ({
  isOpen,
  onClose,
  user,
  onOwnerAuthenticated,
}) => {
  const [submitting, setSubmitting] = useState(false);
  const [requestingOtp, setRequestingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState('');
  const [challengeToken, setChallengeToken] = useState<string | null>(null);
  const [emailHint, setEmailHint] = useState<string | null>(null);
  const [otpVerified, setOtpVerified] = useState(false);
  const requestedOnOpenRef = useRef(false);

  const isOwner = isVerifiedOwner(user);

  const requestNewOtp = useCallback(async () => {
    setAuthError(null);
    setRequestingOtp(true);
    setOtpVerified(false);
    setOtpCode('');
    try {
      const response = await fetch('/api/owner-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'request' }),
      });
      const data = (await response.json()) as {
        challengeToken?: string;
        emailHint?: string;
        error?: string;
      };
      if (!response.ok || !data.challengeToken) {
        setChallengeToken(null);
        setAuthError(
          data.error ||
            'Unable to send your 9-character password email right now.'
        );
        return;
      }
      setChallengeToken(data.challengeToken);
      setEmailHint(data.emailHint || 'your registered email');
    } catch {
      setChallengeToken(null);
      setAuthError('Network error while requesting a new 9-character password.');
    } finally {
      setRequestingOtp(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) {
      requestedOnOpenRef.current = false;
      setOtpCode('');
      setChallengeToken(null);
      setEmailHint(null);
      setOtpVerified(false);
      setAuthError(null);
      return;
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);

    if (!isOwner && !requestedOnOpenRef.current) {
      requestedOnOpenRef.current = true;
      void requestNewOtp();
    }

    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isOwner, onClose, requestNewOtp]);

  if (!isOpen) return null;

  const trimmedCode = otpCode.trim();
  const isCodeFormatValid =
    /^[A-Za-z0-9]{9}$/.test(trimmedCode) &&
    /[A-Za-z]/.test(trimmedCode) &&
    /[0-9]/.test(trimmedCode);

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (!challengeToken) {
      setAuthError(
        'No active 9-character password challenge. Click Send New Password first.'
      );
      return;
    }

    if (!isCodeFormatValid) {
      setAuthError(
        'Enter the exact 9-character password (letters and numbers) sent to your email.'
      );
      return;
    }

    setVerifyingOtp(true);
    try {
      const response = await fetch('/api/owner-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'verify',
          code: trimmedCode,
          challengeToken,
        }),
      });
      const data = (await response.json()) as {
        verified?: boolean;
        error?: string;
      };
      if (!response.ok || !data.verified) {
        setAuthError(
          data.error ||
            'Incorrect 9-character password. Check your email or send a new one.'
        );
        return;
      }
      setOtpVerified(true);
      setOtpCode('');
      setChallengeToken(null);
    } catch {
      setAuthError('Unable to verify password right now. Please try again.');
    } finally {
      setVerifyingOtp(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!otpVerified) {
      setAuthError('Verify the 9-character email password first.');
      return;
    }
    setAuthError(null);
    setSubmitting(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (isVerifiedOwner(result.user)) {
        onOwnerAuthenticated();
        onClose();
      } else {
        setAuthError(
          `Signed in as ${result.user.email || 'another account'}. Portfolio editing is locked to the verified owner account only.`
        );
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.includes('auth/popup-closed-by-user')) {
        setAuthError('Sign-in popup was closed before completing.');
      } else if (message.includes('auth/unauthorized-domain')) {
        setAuthError(
          'This domain is not yet authorized in Firebase Authentication. Add this site domain under Firebase Console > Authentication > Settings > Authorized domains.'
        );
      } else {
        setAuthError('Unable to sign in with Google right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    setSubmitting(true);
    try {
      await signOut(auth);
      onClose();
    } catch {
      setAuthError('Could not sign out cleanly. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Owner Verification"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#111214]/55 dark:bg-black/80 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#121317] text-[#111214] dark:text-zinc-100 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800">
              {isOwner ? (
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : otpVerified ? (
                <Lock className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
              ) : (
                <KeyRound className="w-4 h-4 text-[#2563EB] dark:text-blue-400" />
              )}
            </span>
            <div>
              <h2 className="font-display text-base font-bold tracking-tight">
                Owner Verification
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isOwner
                  ? 'Verified owner session active'
                  : otpVerified
                  ? 'Step 2 of 2 · Sign in with Google'
                  : 'Step 1 of 2 · 9-character email password'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close owner verification"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {user && !isOwner && (
            <div className="rounded-xl border border-amber-200 dark:border-amber-900/70 bg-amber-50/70 dark:bg-amber-950/30 p-4 space-y-2 text-xs text-amber-900 dark:text-amber-200">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="w-4 h-4 shrink-0" />
                <span>Restricted Account</span>
              </div>
              <p className="leading-relaxed">
                Signed in as <span className="font-mono">{user.email}</span>.
                Editing is restricted to the portfolio owner.
              </p>
            </div>
          )}

          {isOwner && user ? (
            <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 space-y-1.5 text-xs text-emerald-900 dark:text-emerald-200">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>Verified Owner Session Active</span>
              </div>
              <p className="font-mono text-[11px] opacity-90">{user.email}</p>
            </div>
          ) : !otpVerified ? (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-900/60 p-3.5 flex items-start gap-3 text-xs text-zinc-600 dark:text-zinc-300">
                <Mail className="w-4 h-4 text-[#2563EB] dark:text-blue-400 shrink-0 mt-0.5" />
                <div className="space-y-1 leading-relaxed">
                  {requestingOtp ? (
                    <span>Sending a fresh 9-character password to your email...</span>
                  ) : emailHint ? (
                    <span>
                      Sent a new 9-character password (letters + numbers) to{' '}
                      <span className="font-mono font-semibold text-[#111214] dark:text-zinc-100">
                        {emailHint}
                      </span>
                      . Every login generates a brand-new code.
                    </span>
                  ) : (
                    <span>
                      Request a fresh 9-character alphanumeric password sent to
                      your connected email before signing in.
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="owner-otp-input"
                    className="text-xs font-medium text-zinc-700 dark:text-zinc-300"
                  >
                    9-Character Email Password
                  </label>
                  <span className="font-mono text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                    {trimmedCode.length} / 9
                  </span>
                </div>
                <input
                  id="owner-otp-input"
                  type="text"
                  value={otpCode}
                  onChange={(e) =>
                    setOtpCode(
                      e.target.value.replace(/[^A-Za-z0-9]/g, '').slice(0, 9)
                    )
                  }
                  maxLength={9}
                  minLength={9}
                  autoComplete="one-time-code"
                  spellCheck={false}
                  autoFocus
                  placeholder="e.g. a7K9m2P4x"
                  className="w-full px-4 py-3 font-mono text-base tracking-[0.22em] text-center bg-white dark:bg-[#0D0E12] text-[#111214] dark:text-zinc-100 placeholder:text-zinc-400 dark:placeholder:text-zinc-600 placeholder:tracking-normal border border-zinc-200 dark:border-zinc-800 rounded-lg focus:outline-none focus:border-[#2563EB] dark:focus:border-blue-400 transition-colors"
                />
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Must be all 9 characters (letters + numbers, case-sensitive).
                </p>
              </div>

              <div className="flex flex-col gap-2">
                <button
                  type="submit"
                  disabled={
                    verifyingOtp ||
                    requestingOtp ||
                    !challengeToken ||
                    !isCodeFormatValid
                  }
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>
                    {verifyingOtp
                      ? 'Verifying Password...'
                      : 'Verify & Continue to Login'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => void requestNewOtp()}
                  disabled={requestingOtp || verifyingOtp}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-medium text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${requestingOtp ? 'animate-spin' : ''}`}
                  />
                  <span>
                    {requestingOtp
                      ? 'Sending New Password...'
                      : 'Send New 9-Character Password'}
                  </span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/70 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5 flex items-center gap-2.5 text-xs text-emerald-900 dark:text-emerald-200">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  9-character email password verified. Complete Google Sign-In
                  below to unlock editing.
                </span>
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={submitting}
                className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-3 text-sm font-medium text-white bg-[#111214] dark:bg-zinc-100 dark:text-zinc-950 rounded-lg hover:bg-[#2563EB] dark:hover:bg-[#3B82F6] dark:hover:text-white transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Lock className="w-4 h-4" />
                <span>
                  {submitting
                    ? 'Verifying Google Account...'
                    : user
                    ? 'Switch Google Account'
                    : 'Sign in with Google as Owner'}
                </span>
              </button>
            </div>
          )}

          {authError && (
            <p
              className="text-xs text-red-600 dark:text-red-400 leading-relaxed bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 rounded-lg p-3"
              role="alert"
            >
              {authError}
            </p>
          )}

          {user && (
            <button
              type="button"
              onClick={handleSignOut}
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
