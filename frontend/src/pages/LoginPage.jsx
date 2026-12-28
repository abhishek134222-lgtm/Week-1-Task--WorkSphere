import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Lock, Mail } from 'lucide-react';
import { getDashboardPathForRole, useAuth } from '../context/AuthContext';
import Logo from '../components/Logo';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const notice = location.state?.message || '';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (!password) {
      setError('Please enter your password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(trimmedEmail, password);
      navigate(getDashboardPathForRole(user.role), { replace: true });
    } catch (err) {
      setError(err.message || 'Invalid email or password.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--ws-page)] lg:bg-[var(--ws-surface)]">
      {/* Desktop brand panel */}
      <div className="hidden lg:flex lg:w-[42%] ws-brand-panel bg-[#26344B] dark:bg-[#0f172a] dark:border-r dark:border-[var(--ws-border)] text-white px-14 py-12 flex-col justify-center">
        <div className="max-w-sm">
          <Logo size={48} inverted className="mb-7" />
          <h1 className="text-5xl font-bold tracking-tight mb-4 text-white">WorkSphere</h1>
          <p className="text-slate-300 text-base leading-relaxed">
            Manage projects, teams and tasks in one place.
          </p>
        </div>
      </div>

      {/* Centred card on mobile/tablet, seamless form panel on desktop */}
      <div className="flex-1 flex items-center justify-center px-4 py-10 sm:px-12 bg-[var(--ws-page)] lg:bg-[var(--ws-surface)]">
        <div className="ws-page-enter w-full max-w-md bg-[var(--ws-surface)] rounded-2xl border border-[var(--ws-border)] shadow-sm p-6 sm:p-8 lg:bg-transparent lg:border-0 lg:shadow-none lg:p-0">
          <div className="flex items-center gap-3 mb-6 lg:hidden">
            <Logo size={36} />
            <span className="text-lg font-bold text-[var(--ws-text)] tracking-tight">WorkSphere</span>
          </div>

          <p className="text-xs font-semibold uppercase tracking-widest text-[var(--ws-muted)] mb-2">
            Workspace Access
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-[var(--ws-text)] tracking-tight mb-1.5">
            Sign in
          </h2>
          <p className="text-sm text-[var(--ws-muted)] mb-7">
            Enter your credentials to access WorkSphere.
          </p>

          {notice && !error && (
            <div
              role="status"
              className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-200"
            >
              {notice}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="mb-5 rounded-lg border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/60 px-4 py-3 text-sm text-red-700 dark:text-red-200"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-[#F8FAFC] pl-10 pr-4 py-2.5 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#26344B] focus:bg-white focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-[#1E293B] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-[#F8FAFC] pl-10 pr-11 py-2.5 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#26344B] focus:bg-white focus:outline-none transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] rounded-lg bg-[#26344B] hover:bg-[#1E293B] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] disabled:opacity-60 text-white font-medium text-sm py-2.5 px-4 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>{submitting ? 'Signing in...' : 'Login'}</span>
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[var(--ws-border)] text-center text-sm text-[var(--ws-muted)]">
            Need workspace access?{' '}
            <Link
              to="/create-account"
              className="font-medium text-[#26344B] dark:text-blue-400 hover:underline"
            >
              Create account
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
