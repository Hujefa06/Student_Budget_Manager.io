import React, { useState } from 'react';
import {
  KeyRound,
  Lock,
  LogIn,
  Mail,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useFinance } from '../../context/useFinance';

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    authModalMode,
    openAuthModal,
    closeAuthModal,
    isSupabaseConfigured,
    signIn,
    signUp,
    requestPasswordReset,
    updateAccountPassword,
  } = useFinance();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!authModalOpen) return null;

  const switchMode = (nextMode: typeof authModalMode) => {
    setErrorMsg(null);
    setInfoMsg(null);
    openAuthModal(nextMode);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (!isSupabaseConfigured) {
      setErrorMsg(
        'Supabase URL and publishable key are not configured yet in environment variables.'
      );
      return;
    }

    if (authModalMode === 'reset') {
      if (!email.trim()) {
        setErrorMsg('Please enter your account email.');
        return;
      }
      setSubmitting(true);
      const res = await requestPasswordReset(email);
      setSubmitting(false);
      if (res.error) setErrorMsg(res.error);
      else setInfoMsg('Check your email for the password reset link.');
      return;
    }

    if (authModalMode === 'update-password') {
      if (password.length < 6) {
        setErrorMsg('New password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      const res = await updateAccountPassword(password);
      setSubmitting(false);
      if (res.error) setErrorMsg(res.error);
      return;
    }

    if (!email.trim() || !password) {
      setErrorMsg('Email and password are required.');
      return;
    }

    if (authModalMode === 'register') {
      if (!fullName.trim() || fullName.trim().length < 2) {
        setErrorMsg('Full name must be at least 2 characters.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('Password must be at least 6 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      const res = await signUp(fullName, email, password);
      setSubmitting(false);
      if (res.error) {
        setErrorMsg(res.error);
      } else if (res.needsEmailConfirmation) {
        setInfoMsg('Account created! Verify your email address, then log in.');
      }
      return;
    }

    setSubmitting(true);
    const res = await signIn(email, password);
    setSubmitting(false);
    if (res.error) setErrorMsg(res.error);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
    >
      <div className="glass-panel-strong w-full max-w-md rounded-2xl border border-cyan-400/30 p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-primary-theme text-xl font-extrabold">
              {authModalMode === 'login' && 'Student Sign In'}
              {authModalMode === 'register' && 'Create Student Account'}
              {authModalMode === 'reset' && 'Reset Password'}
              {authModalMode === 'update-password' && 'Set New Password'}
            </h2>
            <p className="text-muted-theme mt-0.5 text-xs">
              Sync budgets, transactions, and savings goals privately with Supabase.
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            aria-label="Close authentication modal"
            className="text-muted-theme hover:text-primary-theme rounded-lg p-1"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {(authModalMode === 'login' || authModalMode === 'register') && (
          <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl border border-slate-500/20 p-1">
            <button
              type="button"
              onClick={() => switchMode('login')}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                authModalMode === 'login'
                  ? 'btn-primary-gradient text-white'
                  : 'text-secondary-theme hover:text-primary-theme'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('register')}
              className={`rounded-lg py-2 text-xs font-bold transition ${
                authModalMode === 'register'
                  ? 'btn-primary-gradient text-white'
                  : 'text-secondary-theme hover:text-primary-theme'
              }`}
            >
              Register
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          {authModalMode === 'register' && (
            <div>
              <label htmlFor="auth-fullname" className="text-secondary-theme mb-1 block text-xs font-semibold">
                Full Name
              </label>
              <div className="relative">
                <User className="text-muted-theme pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                <input
                  id="auth-fullname"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Huzaifa Shaikh"
                  className="sw-input !pl-9"
                />
              </div>
            </div>
          )}

          {authModalMode !== 'update-password' && (
            <div>
              <label htmlFor="auth-email" className="text-secondary-theme mb-1 block text-xs font-semibold">
                Student Email
              </label>
              <div className="relative">
                <Mail className="text-muted-theme pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@university.edu"
                  className="sw-input !pl-9"
                />
              </div>
            </div>
          )}

          {authModalMode !== 'reset' && (
            <div>
              <label htmlFor="auth-password" className="text-secondary-theme mb-1 block text-xs font-semibold">
                {authModalMode === 'update-password' ? 'New Password' : 'Password'}
              </label>
              <div className="relative">
                <Lock className="text-muted-theme pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="sw-input !pl-9"
                />
              </div>
            </div>
          )}

          {(authModalMode === 'register' || authModalMode === 'update-password') && (
            <div>
              <label htmlFor="auth-confirm" className="text-secondary-theme mb-1 block text-xs font-semibold">
                Confirm Password
              </label>
              <div className="relative">
                <KeyRound className="text-muted-theme pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                <input
                  id="auth-confirm"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="sw-input !pl-9"
                />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
              {errorMsg}
            </div>
          )}

          {infoMsg && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
              {infoMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="btn-primary-gradient inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-bold disabled:opacity-60"
          >
            {authModalMode === 'login' && (
              <>
                <LogIn className="h-4 w-4" />
                <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
              </>
            )}
            {authModalMode === 'register' && (
              <>
                <UserPlus className="h-4 w-4" />
                <span>{submitting ? 'Creating Account...' : 'Create Account'}</span>
              </>
            )}
            {authModalMode === 'reset' && (
              <>
                <Mail className="h-4 w-4" />
                <span>{submitting ? 'Sending Reset Link...' : 'Send Reset Link'}</span>
              </>
            )}
            {authModalMode === 'update-password' && (
              <>
                <KeyRound className="h-4 w-4" />
                <span>{submitting ? 'Updating...' : 'Update Password'}</span>
              </>
            )}
          </button>

          <div className="flex items-center justify-between text-xs">
            {authModalMode === 'login' ? (
              <button
                type="button"
                onClick={() => switchMode('reset')}
                className="text-cyan-400 hover:underline"
              >
                Forgot password?
              </button>
            ) : (
              <button
                type="button"
                onClick={() => switchMode('login')}
                className="text-cyan-400 hover:underline"
              >
                Back to Sign In
              </button>
            )}
            <span className="text-muted-theme">Local offline mode always works</span>
          </div>
        </form>
      </div>
    </div>
  );
};
