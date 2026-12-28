import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { getDashboardPathForRole, useAuth } from '../context/AuthContext';

export default function NotFoundPage() {
  const { user } = useAuth();
  const target = user ? getDashboardPathForRole(user.role) : '/login';

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--ws-page)] px-6 text-center">
      <p className="text-xs font-semibold uppercase tracking-widest text-[var(--ws-muted)] mb-2">404</p>
      <h1 className="text-3xl font-bold text-[var(--ws-text)] mb-2">Page not found</h1>
      <p className="text-sm text-[var(--ws-muted)] max-w-md mb-6">
        The page you are looking for does not exist or has been moved.
      </p>
      <Link
        to={target}
        className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#26344B] hover:bg-[#1E293B] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] text-white text-sm font-medium px-5 py-2.5"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>{user ? 'Back to Dashboard' : 'Go to Sign In'}</span>
      </Link>
    </div>
  );
}

