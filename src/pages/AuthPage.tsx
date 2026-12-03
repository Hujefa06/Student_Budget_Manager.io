import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
  Wallet,
  WifiOff,
} from 'lucide-react';
import { TiltCard } from '../components/ui/TiltCard';
import { useFinance } from '../context/useFinance';

export const AuthPage: React.FC = () => {
  const {
    authModalMode,
    openAuthModal,
    isSupabaseConfigured,
    isOnline,
    navigate,
    signIn,
    signUp,
    requestPasswordReset,
    updateAccountPassword,
    intendedPage,
  } = useFinance();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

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
        'Supabase keys are not configured in this build yet (VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY). Add them to GitHub Actions secrets or .env to enable cloud login.'
      );
      return;
    }

    if (!isOnline) {
      setErrorMsg(
        'You are currently offline. Reconnect to the internet to sign in, register, or reset your password.'
      );
      return;
    }

    if (authModalMode === 'reset') {
      if (!email.trim() || !email.includes('@')) {
        setErrorMsg('Enter a valid email address.');
        return;
      }
      setSubmitting(true);
      const res = await requestPasswordReset(email);
      setSubmitting(false);
      if (res.error) setErrorMsg(res.error);
      else setInfoMsg('Password reset link sent. Check your inbox and spam folder.');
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

    if (!email.trim() || !email.includes('@')) {
      setErrorMsg('Please enter a valid student email address.');
      return;
    }
    if (!password) {
      setErrorMsg('Password is required.');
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
        setInfoMsg(
          'Account created! Please check your email and click the confirmation link, then sign in.'
        );
      }
      return;
    }

    setSubmitting(true);
    const res = await signIn(email, password);
    setSubmitting(false);
    if (res.error) setErrorMsg(res.error);
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-9rem)] max-w-5xl items-center py-4">
      <div className="grid w-full items-center gap-8 lg:grid-cols-12">
        {/* Left Brand & Security Column */}
        <div className="space-y-6 lg:col-span-6">
          <button
            type="button"
            onClick={() => navigate('landing')}
            className="glass-panel text-secondary-theme hover:text-primary-theme inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Home
          </button>

          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-600 via-purple-600 to-cyan-500 shadow-lg shadow-blue-500/30">
              <Wallet className="h-6 w-6 text-white" />
            </div>
            <div>
              <h1 className="text-primary-theme text-2xl font-extrabold tracking-tight">
                Spend <span className="gradient-text">Wise</span>
              </h1>
              <p className="text-muted-theme text-xs">Smart Student Budget Manager</p>
            </div>
          </div>

          <h2 className="text-primary-theme text-3xl leading-tight font-extrabold sm:text-4xl">
            Sign in to unlock your <span className="gradient-text">Private Budget Vault</span>.
          </h2>

          <p className="text-secondary-theme text-sm leading-relaxed sm:text-base">
            Every student gets an isolated Supabase PostgreSQL workspace protected by Row Level
            Security (RLS) with seamless IndexedDB offline backup.
          </p>

          <div className="space-y-3">
            <div className="glass-panel flex items-start gap-3 rounded-2xl p-4">
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
              <div>
                <p className="text-primary-theme text-sm font-bold">Private Per-Student Isolation</p>
                <p className="text-muted-theme text-xs">
                  Transactions, budgets, and savings goals are scoped strictly to your account via
                  Supabase RLS.
                </p>
              </div>
            </div>

            <div className="glass-panel flex items-start gap-3 rounded-2xl p-4">
              <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-cyan-400" />
              <div>
                <p className="text-primary-theme text-sm font-bold">Offline-First Cloud Sync</p>
                <p className="text-muted-theme text-xs">
                  Once signed in, keep adding or editing expenses offline — changes sync
                  automatically when internet returns.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right Auth Form Card */}
        <div className="lg:col-span-6">
          <TiltCard className="border border-cyan-400/25 p-6 sm:p-8">
            {intendedPage && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-cyan-500/10 px-3.5 py-2.5 text-xs text-cyan-200">
                <Lock className="h-4 w-4 shrink-0 text-cyan-400" />
                <span>Sign in or create an account to access your private budget pages.</span>
              </div>
            )}

            {!isSupabaseConfigured && (
              <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-3 text-xs text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <div>
                  <p className="font-bold">Supabase configuration required</p>
                  <p className="mt-0.5 opacity-90">
                    Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in
                    GitHub Actions secrets (or local <code>.env</code>) and run{' '}
                    <code>supabase/schema.sql</code> to activate authentication.
                  </p>
                </div>
              </div>
            )}

            {!isOnline && (
              <div className="mb-4 flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-200">
                <WifiOff className="h-4 w-4 shrink-0 text-amber-400" />
                <span>You are offline. Reconnect to sign in or create an account.</span>
              </div>
            )}

            <div className="mb-5">
              <h3 className="text-primary-theme text-xl font-extrabold">
                {authModalMode === 'login' && 'Welcome Back'}
                {authModalMode === 'register' && 'Create Student Account'}
                {authModalMode === 'reset' && 'Reset Password'}
                {authModalMode === 'update-password' && 'Set New Password'}
              </h3>
              <p className="text-muted-theme mt-0.5 text-xs">
                {authModalMode === 'login' && 'Enter your email and password to continue.'}
                {authModalMode === 'register' &&
                  'Start tracking expenses, monthly budgets, and savings goals.'}
                {authModalMode === 'reset' &&
                  'We will send a password recovery link to your email.'}
                {authModalMode === 'update-password' && 'Choose a strong new password.'}
              </p>
            </div>

            {(authModalMode === 'login' || authModalMode === 'register') && (
              <div className="mb-5 grid grid-cols-2 gap-2 rounded-xl border border-slate-500/20 p-1">
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`rounded-lg py-2.5 text-xs font-bold transition ${
                    authModalMode === 'login'
                      ? 'btn-primary-gradient text-white'
                      : 'text-secondary-theme hover:text-primary-theme'
                  }`}
                >
                  Login
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className={`rounded-lg py-2.5 text-xs font-bold transition ${
                    authModalMode === 'register'
                      ? 'btn-primary-gradient text-white'
                      : 'text-secondary-theme hover:text-primary-theme'
                  }`}
                >
                  Sign Up
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {authModalMode === 'register' && (
                <div>
                  <label
                    htmlFor="page-auth-fullname"
                    className="text-secondary-theme mb-1.5 block text-xs font-semibold"
                  >
                    Full Name
                  </label>
                  <div className="relative">
                    <User className="text-muted-theme pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                    <input
                      id="page-auth-fullname"
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Hujefa Shaikh"
                      className="sw-input !pl-9"
                    />
                  </div>
                </div>
              )}

              {authModalMode !== 'update-password' && (
                <div>
                  <label
                    htmlFor="page-auth-email"
                    className="text-secondary-theme mb-1.5 block text-xs font-semibold"
                  >
                    Email Address
                  </label>
                  <div className="relative">
                    <Mail className="text-muted-theme pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                    <input
                      id="page-auth-email"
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
                  <label
                    htmlFor="page-auth-password"
                    className="text-secondary-theme mb-1.5 block text-xs font-semibold"
                  >
                    {authModalMode === 'update-password' ? 'New Password' : 'Password'}
                  </label>
                  <div className="relative">
                    <Lock className="text-muted-theme pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                    <input
                      id="page-auth-password"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="sw-input !pr-10 !pl-9"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="text-muted-theme hover:text-primary-theme absolute top-1/2 right-3 -translate-y-1/2"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" />
                      ) : (
                        <Eye className="h-4 w-4" />
                      )}
                    </button>
                  </div>
                </div>
              )}

              {(authModalMode === 'register' || authModalMode === 'update-password') && (
                <div>
                  <label
                    htmlFor="page-auth-confirm"
                    className="text-secondary-theme mb-1.5 block text-xs font-semibold"
                  >
                    Confirm Password
                  </label>
                  <div className="relative">
                    <KeyRound className="text-muted-theme pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2" />
                    <input
                      id="page-auth-confirm"
                      type={showPassword ? 'text' : 'password'}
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
                <div className="flex items-start gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{infoMsg}</span>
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
                    <span>{submitting ? 'Signing In...' : 'Sign In to Spend Wise'}</span>
                  </>
                )}
                {authModalMode === 'register' && (
                  <>
                    <UserPlus className="h-4 w-4" />
                    <span>{submitting ? 'Creating Account...' : 'Create Student Account'}</span>
                  </>
                )}
                {authModalMode === 'reset' && (
                  <>
                    <Mail className="h-4 w-4" />
                    <span>{submitting ? 'Sending Link...' : 'Send Reset Link'}</span>
                  </>
                )}
                {authModalMode === 'update-password' && (
                  <>
                    <KeyRound className="h-4 w-4" />
                    <span>{submitting ? 'Updating...' : 'Update Password'}</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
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
                    Already have an account? Login
                  </button>
                )}
                {authModalMode === 'login' && (
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="text-secondary-theme hover:text-primary-theme"
                  >
                    Need an account? Sign Up
                  </button>
                )}
              </div>
            </form>
          </TiltCard>
        </div>
      </div>
    </div>
  );
};
