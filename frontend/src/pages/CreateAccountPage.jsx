import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { joinRequestsApi } from '../api/client';
import Logo from '../components/Logo';

export default function CreateAccountPage() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('EMPLOYEE');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccessMessage('');

    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName) {
      setError('Please enter your full name.');
      return;
    }
    if (!trimmedEmail) {
      setError('Please enter your email address.');
      return;
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await joinRequestsApi.submit({
        name: trimmedName,
        email: trimmedEmail,
        password,
        role,
      });
      setSuccessMessage(
        res?.message || 'If your account request is eligible, it has been submitted for review.'
      );
      setName('');
      setEmail('');
      setPassword('');
      setRole('EMPLOYEE');
    } catch (err) {
      setError(err.message || 'Unable to submit your account request.');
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
            Request workspace access. An administrator or manager will review your request before activation.
          </p>
        </div>
      </div>

      {/* Form panel */}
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
            Create account
          </h2>
          <p className="text-sm text-[var(--ws-muted)] mb-7">
            Submit your details for approval.
          </p>

          {successMessage && (
            <div
              role="status"
              className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 dark:border-emerald-800 dark:bg-emerald-950/60 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-200"
            >
              {successMessage}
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

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label htmlFor="req-name" className="block text-sm font-medium text-[var(--ws-text)] mb-1.5">
                Full Name
              </label>
              <div className="relative">
                <User className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="req-name"
                  type="text"
                  autoComplete="name"
                  placeholder="Alex Rivera"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-[#F8FAFC] pl-10 pr-4 py-2.5 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#26344B] focus:bg-white focus:outline-none transition-colors"
                />
              </div>
            </div>

            <div>
              <label htmlFor="req-email" className="block text-sm font-medium text-[var(--ws-text)] mb-1.5">
                Email
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="req-email"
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
              <label htmlFor="req-password" className="block text-sm font-medium text-[var(--ws-text)] mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="req-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  placeholder="Minimum 8 characters"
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

            <div>
              <label htmlFor="req-role" className="block text-sm font-medium text-[var(--ws-text)] mb-1.5">
                Requested Role
              </label>
              <select
                id="req-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#1E293B] focus:border-[#26344B] focus:bg-white focus:outline-none transition-colors"
              >
                <option value="EMPLOYEE">Employee</option>
                <option value="MANAGER">Manager</option>
                <option value="ADMIN">Admin</option>
              </select>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[44px] rounded-lg bg-[#26344B] hover:bg-[#1E293B] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] disabled:opacity-60 text-white font-medium text-sm py-2.5 px-4 flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <span>{submitting ? 'Submitting...' : 'Request Account'}</span>
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          <div className="mt-6 pt-5 border-t border-[var(--ws-border)] text-center">
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-[#26344B] dark:text-blue-400 hover:underline min-h-[44px] px-2"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Sign in</span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

