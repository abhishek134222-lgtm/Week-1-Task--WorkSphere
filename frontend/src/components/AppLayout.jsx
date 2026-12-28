import { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { LogOut, Menu, Moon, Sun, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import Logo from './Logo';

export default function AppLayout({ navItems, children }) {
  const { logout } = useAuth();
  const { dark, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  function handleLogout() {
    logout();
    navigate('/login', { replace: true });
  }

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[var(--ws-surface)] border-r border-[var(--ws-border)] w-64">
      <div className="flex items-center justify-between px-5 py-5">
        <div className="flex items-center gap-3">
          <Logo size={32} />
          <span className="text-base font-bold text-[var(--ws-text)] tracking-tight">WorkSphere</span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="lg:hidden min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-[var(--ws-muted)] hover:bg-[var(--ws-raised)]"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="px-5 pt-2 pb-2">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ws-muted)]">
          Workspace
        </p>
      </div>

      <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-[#EAF0F7] text-[#1E293B] font-semibold dark:bg-blue-950/70 dark:text-blue-200 border border-transparent dark:border-blue-800/60'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70 hover:text-[#1E293B] dark:hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 space-y-1">
        <button
          type="button"
          onClick={toggleTheme}
          className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-[#1E293B] transition-colors cursor-pointer"
        >
          {dark ? <Sun className="h-4 w-4 shrink-0" /> : <Moon className="h-4 w-4 shrink-0" />}
          <span>{dark ? 'Light Mode' : 'Dark Mode'}</span>
        </button>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full min-h-[44px] flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-[#1E293B] transition-colors cursor-pointer"
        >
          <LogOut className="h-4 w-4 shrink-0" />
          <span>Logout</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--ws-page)] text-[var(--ws-text)] overflow-x-hidden">
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-50">{sidebarContent}</div>
        </div>
      )}

      <div className="flex-1 lg:pl-64 min-w-0 flex flex-col">
        <header className="lg:hidden sticky top-0 z-20 bg-[var(--ws-surface)] border-b border-[var(--ws-border)] px-4 py-2 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Logo size={28} />
            <span className="font-bold text-sm text-[var(--ws-text)]">WorkSphere</span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label={dark ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {dark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
            </button>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>

        <main
          key={location.pathname}
          className="ws-page-enter flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto min-w-0"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
