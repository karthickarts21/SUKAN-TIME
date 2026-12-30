import React, { useEffect, useState } from 'react';
import { ModalPortal } from './ModalPortal';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  auth,
  sendPasswordResetToEmail,
  sendVerificationToCurrentUser,
  syncUserProfile,
} from '../services/firebase';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  onSyncNow?: () => Promise<void>;
  isSyncing?: boolean;
  lastSyncedNotice?: string;
  syncStatus?: 'connected' | 'syncing' | 'offline' | 'error' | 'disconnected';
  onEmailVerifiedChange?: (verified: boolean) => void;
}

type AuthMode = 'signin' | 'signup' | 'forgot';

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  onEmailVerifiedChange,
}) => {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [verifySending, setVerifySending] = useState<boolean>(false);
  const [verifyCooldown, setVerifyCooldown] = useState<number>(0);
  const [isRefreshingVerify, setIsRefreshingVerify] = useState<boolean>(false);
  const [resetCooldown, setResetCooldown] = useState<number>(0);
  const [resetSending, setResetSending] = useState<boolean>(false);
  const [emailVerifiedState, setEmailVerifiedState] = useState<boolean>(
    Boolean(currentUser?.emailVerified)
  );

  useEffect(() => {
    setEmailVerifiedState(Boolean(currentUser?.emailVerified));
    if (!isOpen || !currentUser || currentUser.emailVerified) return;

    let cancelled = false;
    const silentCheck = async () => {
      try {
        await currentUser.reload();
        if (cancelled) return;
        const verified = Boolean(auth.currentUser?.emailVerified);
        setEmailVerifiedState(verified);
        if (verified) {
          onEmailVerifiedChange?.(true);
        }
      } catch {
        // ignore silent background refresh failures
      }
    };

    void silentCheck();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void silentCheck();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [currentUser, isOpen, onEmailVerifiedChange]);

  useEffect(() => {
    if (verifyCooldown <= 0 && resetCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setVerifyCooldown((c) => (c <= 1 ? 0 : c - 1));
      setResetCooldown((c) => (c <= 1 ? 0 : c - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [verifyCooldown, resetCooldown]);

  if (!isOpen) return null;

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setErrorMsg('');
    setSuccessMsg('');
    setMode('signin');
  };

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setErrorMsg('Please enter your email address.');
      return;
    }

    if (mode === 'forgot') {
      setLoading(true);
      try {
        await sendPasswordResetToEmail(trimmedEmail);
        setResetCooldown(60);
        setSuccessMsg(
          'Password reset link sent! Check your inbox (and Spam/Promotions folder) to reset your SalaryBro password.'
        );
      } catch (err: any) {
        const code = String(err?.code || '');
        if (code === 'auth/invalid-email') {
          setErrorMsg('The email address is not valid.');
        } else if (code === 'auth/user-not-found') {
          setErrorMsg('No SalaryBro account found with this email.');
        } else if (code === 'auth/too-many-requests') {
          setErrorMsg('Too many reset requests. Please wait a few minutes and try again.');
        } else if (code === 'auth/operation-not-allowed') {
          setErrorMsg('Email/Password sign-in is not enabled in Firebase Console yet.');
        } else if (code === 'auth/network-request-failed') {
          setErrorMsg('Network issue. Please check your internet connection.');
        } else {
          setErrorMsg('Could not send the reset link right now. Please try again.');
        }
      } finally {
        setLoading(false);
      }
      return;
    }

    if (!password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }

    if (mode === 'signup' && password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        const userCred = await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );
        await syncUserProfile(userCred.user);

        try {
          await sendVerificationToCurrentUser(userCred.user);
          setVerifyCooldown(60);
          setSuccessMsg(
            'Account created! Verification email sent — check your inbox (and spam folder) to verify your email.'
          );
        } catch {
          setSuccessMsg(
            'Account created successfully! Tap "Send Verification Link" anytime to verify your email.'
          );
        }
      } else {
        const userCred = await signInWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );
        await syncUserProfile(userCred.user);
        setSuccessMsg('Signed in successfully.');
        setTimeout(() => {
          onClose();
        }, 1000);
      }
    } catch (err: any) {
      const code = String(err?.code || '');
      let message = 'An error occurred during authentication.';
      if (code === 'auth/invalid-email') {
        message = 'The email address is not valid.';
      } else if (
        code === 'auth/user-not-found' ||
        code === 'auth/wrong-password' ||
        code === 'auth/invalid-credential'
      ) {
        message = 'Invalid email or password. Use "Forgot Password?" if you need to reset it.';
      } else if (code === 'auth/email-already-in-use') {
        message = 'This email is already registered. Please sign in or use "Forgot Password?".';
      } else if (code === 'auth/weak-password') {
        message = 'The password is too weak. Please use at least 6 characters.';
      } else if (code === 'auth/operation-not-allowed') {
        message = 'Email/Password sign-in is not enabled in Firebase Console yet.';
      } else if (code === 'auth/too-many-requests') {
        message = 'Too many attempts. Please wait a few minutes or reset your password.';
      } else if (code === 'auth/network-request-failed') {
        message = 'Network issue. Please check your internet connection.';
      }
      setErrorMsg(message);
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!currentUser || verifyCooldown > 0) return;
    setErrorMsg('');
    setSuccessMsg('');
    setVerifySending(true);
    try {
      await sendVerificationToCurrentUser(currentUser);
      setVerifyCooldown(60);
      setSuccessMsg(
        'Verification link sent to your email. Check your inbox (and spam folder), then tap "Refresh".'
      );
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/too-many-requests') {
        setVerifyCooldown(60);
        setErrorMsg('A verification email was sent recently. Please check your inbox/spam and wait a minute.');
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg('Network issue while sending the verification email.');
      } else {
        setErrorMsg('Could not send the verification email right now. Please try again shortly.');
      }
    } finally {
      setVerifySending(false);
    }
  };

  const handleRefreshVerification = async () => {
    if (!currentUser) return;
    setErrorMsg('');
    setSuccessMsg('');
    setIsRefreshingVerify(true);
    try {
      await currentUser.reload();
      await currentUser.getIdToken(true);
      const verified = Boolean(auth.currentUser?.emailVerified);
      setEmailVerifiedState(verified);
      onEmailVerifiedChange?.(verified);
      if (verified) {
        setSuccessMsg('Email verified! Your SalaryBro account is confirmed.');
      } else {
        setErrorMsg('Email is not verified yet. Please click the link inside your inbox first.');
      }
    } catch {
      setErrorMsg('Could not refresh status right now. Please try again.');
    } finally {
      setIsRefreshingVerify(false);
    }
  };

  const handleSendLoggedInReset = async () => {
    if (!currentUser?.email || resetCooldown > 0) return;
    setErrorMsg('');
    setSuccessMsg('');
    setResetSending(true);
    try {
      await sendPasswordResetToEmail(currentUser.email);
      setResetCooldown(60);
      setSuccessMsg(
        'Password reset link sent to your email. Check your inbox (and Spam/Promotions folder).'
      );
    } catch (err: any) {
      const code = String(err?.code || '');
      if (code === 'auth/too-many-requests') {
        setResetCooldown(60);
        setErrorMsg('A reset email was sent recently. Please check your inbox and wait a minute.');
      } else if (code === 'auth/network-request-failed') {
        setErrorMsg('Network issue while sending the password reset link.');
      } else {
        setErrorMsg('Could not send the password reset link right now. Please try again.');
      }
    } finally {
      setResetSending(false);
    }
  };

  const handleSignOut = async () => {
    setLoading(true);
    try {
      await signOut(auth);
      setSuccessMsg('Signed out successfully.');
      setTimeout(() => {
        resetForm();
        onClose();
      }, 700);
    } catch {
      setErrorMsg('Failed to sign out. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const avatarChar = (currentUser?.displayName?.[0] || currentUser?.email?.[0] || 'U').toUpperCase();
  const displayName =
    currentUser?.displayName ||
    (currentUser?.email ? currentUser.email.split('@')[0] : 'SalaryBro Member');

  return (
    <ModalPortal onClose={onClose}>
      <div
        className="fixed inset-0 z-[90] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-sm sb-backdrop-fade"
        onClick={onClose}
      >
        <div
          className="bg-white border border-slate-200/90 rounded-3xl shadow-2xl w-full max-w-md max-h-[92vh] flex flex-col overflow-hidden sb-pop-in"
          role="dialog"
          aria-modal="true"
          onClick={(e) => e.stopPropagation()}
        >
          {/* HEADER */}
          <div className="px-5 py-4 flex items-center justify-between sb-hero-obsidian text-white shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                <img
                  src="/logo.png"
                  alt="SalaryBro"
                  className="w-6.5 h-6.5 object-contain"
                />
              </div>
              <div className="min-w-0">
                <h2 className="text-[15px] font-extrabold tracking-[-0.02em] leading-tight">
                  {currentUser
                    ? 'Your Account'
                    : mode === 'signup'
                    ? 'Create Account'
                    : mode === 'forgot'
                    ? 'Reset Password'
                    : 'Welcome Back'}
                </h2>
                <span className="text-[11px] text-slate-300/85 block mt-0.5">
                  {currentUser
                    ? 'SalaryBro Member'
                    : mode === 'forgot'
                    ? 'Get a SalaryBro password reset link'
                    : 'Sign in to continue to SalaryBro'}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 text-slate-300 hover:text-white hover:bg-white/10 rounded-xl transition-colors cursor-pointer flex items-center justify-center shrink-0"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* BODY */}
          <div className="p-5 overflow-y-auto space-y-4 text-xs">
            {errorMsg && (
              <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl flex items-start gap-2 sb-pop-in">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span className="text-xs font-medium leading-relaxed">{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-start gap-2 sb-pop-in">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <span className="text-xs font-semibold leading-relaxed">{successMsg}</span>
              </div>
            )}

            {/* VIEW WHEN ALREADY LOGGED IN */}
            {currentUser ? (
              <div className="space-y-4">
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#090D16] text-emerald-300 flex items-center justify-center font-extrabold text-lg shrink-0 shadow-sm">
                    {avatarChar}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="block text-sm font-extrabold text-[#090D16] truncate">
                      {displayName}
                    </span>
                    <span className="block text-xs text-slate-500 break-all leading-snug mt-0.5">
                      {currentUser.email}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-bold mt-1.5 ${
                        emailVerifiedState ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {emailVerifiedState ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Email Verified</span>
                        </>
                      ) : (
                        <>
                          <MailCheck className="w-3.5 h-3.5" />
                          <span>Email Not Verified</span>
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {/* EMAIL VERIFICATION CONTROLS */}
                {!emailVerifiedState && (
                  <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/90 space-y-2.5">
                    <p className="text-[11.5px] text-amber-900 leading-relaxed font-medium">
                      Verify your email to secure your SalaryBro account and recover access easily.
                    </p>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={handleResendVerification}
                        disabled={verifySending || verifyCooldown > 0}
                        className="flex-1 py-2 px-3 rounded-xl sb-btn-primary text-[11.5px] font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        {verifySending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <MailCheck className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {verifyCooldown > 0
                            ? `Retry in ${verifyCooldown}s`
                            : 'Send Verification Link'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRefreshVerification}
                        disabled={isRefreshingVerify}
                        className="py-2 px-3 rounded-xl bg-white hover:bg-slate-100 border border-amber-200 text-[#090D16] text-[11.5px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${isRefreshingVerify ? 'animate-spin' : ''}`}
                        />
                        <span>Refresh</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* CHANGE / RESET PASSWORD VIA FREE EMAIL LINK */}
                {currentUser.email && (
                  <button
                    type="button"
                    onClick={handleSendLoggedInReset}
                    disabled={resetSending || resetCooldown > 0}
                    className="w-full py-2.5 px-3 rounded-xl bg-slate-50 hover:bg-slate-100 border border-slate-200/90 text-[#090D16] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {resetSending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <KeyRound className="w-3.5 h-3.5 text-slate-600" />
                    )}
                    <span>
                      {resetCooldown > 0
                        ? `Reset Link Sent (${resetCooldown}s)`
                        : 'Send Password Reset Link'}
                    </span>
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={onClose}
                    className="py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-[#090D16] rounded-xl font-bold transition-colors cursor-pointer"
                  >
                    Done
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    disabled={loading}
                    className="py-2.5 px-3 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 rounded-xl font-bold transition-colors flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {loading ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <LogOut className="w-3.5 h-3.5" />
                    )}
                    <span>Sign Out</span>
                  </button>
                </div>
              </div>
            ) : (
              /* VIEW WHEN LOGGED OUT: SIGN IN / SIGN UP / FORGOT PASSWORD */
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {mode !== 'forgot' ? (
                  <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                    <button
                      type="button"
                      onClick={() => switchMode('signin')}
                      className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                        mode === 'signin'
                          ? 'bg-white text-[#090D16] shadow-2xs ring-1 ring-slate-200/70'
                          : 'text-slate-500 hover:text-[#090D16]'
                      }`}
                    >
                      Sign In
                    </button>
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                        mode === 'signup'
                          ? 'bg-[#090D16] text-white shadow-2xs'
                          : 'text-slate-500 hover:text-[#090D16]'
                      }`}
                    >
                      Sign Up
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => switchMode('signin')}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-[#090D16] cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Sign In</span>
                  </button>
                )}

                <p className="text-[11px] text-slate-600 leading-normal">
                  {mode === 'signup'
                    ? 'Create an account to save your SalaryBro attendance and salary records. We will send a verification email.'
                    : mode === 'forgot'
                    ? 'Enter your registered email address and we will send you a password reset link for SalaryBro.'
                    : 'Sign in to access your attendance records, salary settings, and daily logs.'}
                </p>

                {/* EMAIL */}
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@example.com"
                      autoComplete="email"
                      className="w-full pl-9 pr-3 py-2.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-[#090D16] focus:ring-2 focus:ring-[#090D16]/10 rounded-xl text-xs font-medium text-[#090D16] outline-none transition-all"
                    />
                  </div>
                </div>

                {/* PASSWORD */}
                {mode !== 'forgot' && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Password
                      </label>
                      {mode === 'signin' && (
                        <button
                          type="button"
                          onClick={() => switchMode('forgot')}
                          className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 hover:underline cursor-pointer"
                        >
                          Forgot Password?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                        className="w-full pl-9 pr-9 py-2.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-[#090D16] focus:ring-2 focus:ring-[#090D16]/10 rounded-xl text-xs font-medium text-[#090D16] outline-none transition-all"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                )}

                {/* CONFIRM PASSWORD (ONLY SIGN UP) */}
                {mode === 'signup' && (
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Confirm Password
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        required
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••"
                        autoComplete="new-password"
                        className="w-full pl-9 pr-3 py-2.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-[#090D16] focus:ring-2 focus:ring-[#090D16]/10 rounded-xl text-xs font-medium text-[#090D16] outline-none transition-all"
                      />
                    </div>
                  </div>
                )}

                {/* SUBMIT BUTTON */}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2.5 px-3 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 mt-2 sb-btn-primary"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>
                        {mode === 'signup'
                          ? 'Creating Account...'
                          : mode === 'forgot'
                          ? 'Sending Reset Link...'
                          : 'Signing In...'}
                      </span>
                    </>
                  ) : (
                    <span>
                      {mode === 'signup'
                        ? 'Sign Up & Verify Email'
                        : mode === 'forgot'
                        ? 'Send Password Reset Link'
                        : 'Sign In to SalaryBro'}
                    </span>
                  )}
                </button>

                {/* TOGGLE SIGN IN / SIGN UP */}
                {mode !== 'forgot' && (
                  <div className="pt-2.5 text-center border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => switchMode(mode === 'signup' ? 'signin' : 'signup')}
                      className="text-xs text-slate-600 hover:text-[#090D16] font-semibold underline underline-offset-2 cursor-pointer"
                    >
                      {mode === 'signup'
                        ? 'Already have an account? Sign In'
                        : "Don't have an account? Sign Up"}
                    </button>
                  </div>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </ModalPortal>
  );
};
