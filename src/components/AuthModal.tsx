import React, { useState } from 'react';
import { ModalPortal } from './ModalPortal';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  User,
} from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  X,
} from 'lucide-react';
import { auth, syncUserProfile } from '../services/firebase';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: User | null;
  onSyncNow?: () => Promise<void>;
  isSyncing?: boolean;
  lastSyncedNotice?: string;
  syncStatus?: 'connected' | 'syncing' | 'offline' | 'error' | 'disconnected';
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  currentUser,
}) => {
  const [isSignUp, setIsSignUp] = useState<boolean>(false);
  const [email, setEmail] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);

  const [loading, setLoading] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');

  if (!isOpen) return null;

  const resetForm = () => {
    setEmail('');
    setPassword('');
    setConfirmPassword('');
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleToggleMode = () => {
    setIsSignUp(!isSignUp);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setErrorMsg('Please enter both email and password.');
      return;
    }

    if (isSignUp && password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters long.');
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const userCred = await createUserWithEmailAndPassword(
          auth,
          trimmedEmail,
          password
        );
        await syncUserProfile(userCred.user);
        setSuccessMsg('Account created successfully.');
        setTimeout(() => {
          onClose();
        }, 1200);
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
        }, 1200);
      }
    } catch (err: any) {
      console.error('Auth error:', err);
      let message = 'An error occurred during authentication.';
      if (err.code === 'auth/invalid-email') {
        message = 'The email address is not valid.';
      } else if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        message = 'Invalid email or password. Please verify and try again.';
      } else if (err.code === 'auth/email-already-in-use') {
        message = 'This email is already registered. Please sign in instead.';
      } else if (err.code === 'auth/weak-password') {
        message = 'The password is too weak. Please use at least 6 characters.';
      } else if (err.message) {
        message = err.message;
      }
      setErrorMsg(message);
    } finally {
      setLoading(false);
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
      }, 800);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to sign out');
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
        <div className="px-5 py-4 flex items-center justify-between sb-hero-obsidian text-white">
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
                {currentUser ? 'Your Account' : isSignUp ? 'Create Account' : 'Welcome Back'}
              </h2>
              <span className="text-[11px] text-slate-300/85 block mt-0.5">
                {currentUser ? 'SalaryBro Member' : 'Sign in to continue to SalaryBro'}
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
              <span className="text-xs font-medium">{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-start gap-2 sb-pop-in">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span className="text-xs font-semibold">{successMsg}</span>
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
                </div>
              </div>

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
            /* VIEW WHEN LOGGED OUT: EMAIL + PASSWORD FORM */
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {/* CLEAR & PROMINENT TABS FOR SIGN IN VS SIGN UP */}
              <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp(false);
                    setErrorMsg('');
                  }}
                  className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                    !isSignUp
                      ? 'bg-white text-[#090D16] shadow-2xs ring-1 ring-slate-200/70'
                      : 'text-slate-500 hover:text-[#090D16]'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsSignUp(true);
                    setErrorMsg('');
                  }}
                  className={`py-2 rounded-lg text-xs font-bold transition-all cursor-pointer text-center ${
                    isSignUp
                      ? 'bg-[#090D16] text-white shadow-2xs'
                      : 'text-slate-500 hover:text-[#090D16]'
                  }`}
                >
                  Sign Up
                </button>
              </div>

              <p className="text-[11px] text-slate-600 leading-normal">
                {isSignUp
                  ? 'Create an account to save your SalaryBro attendance and salary records.'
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
                    className="w-full pl-9 pr-3 py-2.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-[#090D16] focus:ring-2 focus:ring-[#090D16]/10 rounded-xl text-xs font-medium text-[#090D16] outline-none transition-all"
                  />
                </div>
              </div>

              {/* PASSWORD */}
              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-9 py-2.5 bg-slate-50 hover:bg-white focus:bg-white border border-slate-200 focus:border-[#090D16] focus:ring-2 focus:ring-[#090D16]/10 rounded-xl text-xs font-medium text-[#090D16] outline-none transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-lg cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>

              {/* CONFIRM PASSWORD (ONLY SIGN UP) */}
              {isSignUp && (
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
                    <span>{isSignUp ? 'Creating Account...' : 'Signing In...'}</span>
                  </>
                ) : (
                  <span>{isSignUp ? 'Sign Up & Create Account' : 'Sign In to SalaryBro'}</span>
                )}
              </button>

              {/* TOGGLE SIGN IN / SIGN UP */}
              <div className="pt-2.5 text-center border-t border-slate-100">
                <button
                  type="button"
                  onClick={handleToggleMode}
                  className="text-xs text-slate-600 hover:text-[#090D16] font-semibold underline underline-offset-2 cursor-pointer"
                >
                  {isSignUp
                    ? 'Already have an account? Sign In'
                    : "Don't have an account? Sign Up"}
                </button>
              </div>
            </form>
          )}
        </div>
        </div>
      </div>
    </ModalPortal>
  );
};
