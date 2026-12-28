import { AlertTriangle, RefreshCw } from 'lucide-react';

export function SkeletonCards({ count = 3 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="bg-white rounded-xl border border-slate-200 p-5 animate-pulse space-y-3"
        >
          <div className="h-3.5 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
          <div className="h-8 w-16 bg-slate-200 dark:bg-slate-700 rounded" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonBoard() {
  return (
    <div className="flex gap-5 overflow-x-auto pb-2">
      {[0, 1, 2].map((col) => (
        <div
          key={col}
          className="flex-1 min-w-[260px] rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 space-y-3 animate-pulse"
        >
          <div className="h-4 w-24 bg-slate-200 dark:bg-slate-700 rounded" />
          {[0, 1].map((card) => (
            <div
              key={card}
              className="bg-white rounded-lg border border-slate-200 p-4 space-y-2.5"
            >
              <div className="h-4 w-3/4 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-3 w-1/2 bg-slate-200 dark:bg-slate-700 rounded" />
              <div className="h-3 w-full bg-slate-200 dark:bg-slate-700 rounded" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function SkeletonRows({ rows = 4 }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 animate-pulse">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-10 w-full bg-slate-100 dark:bg-slate-700 rounded-lg" />
      ))}
    </div>
  );
}

export function ErrorBanner({ message, onRetry }) {
  return (
    <div
      role="alert"
      className="rounded-xl border border-red-200 bg-red-50 dark:bg-red-950/60 dark:border-red-800 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm text-red-700 dark:text-red-200"
    >
      <div className="flex items-center gap-2.5">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>{message}</span>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-red-300 dark:border-red-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-red-700 dark:text-red-200 hover:bg-red-50 cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Retry</span>
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="bg-[var(--ws-surface)] rounded-xl border border-[var(--ws-border)] p-8 sm:p-10 text-center flex flex-col items-center gap-3">
      {Icon && (
        <div className="h-11 w-11 rounded-full bg-[#EEF2F7] text-[#26344B] dark:bg-slate-800 dark:text-slate-200 flex items-center justify-center">
          <Icon className="h-5 w-5" />
        </div>
      )}
      <div className="space-y-1 max-w-sm">
        <p className="text-sm font-semibold text-[var(--ws-text)]">{title}</p>
        {description && <p className="text-xs text-[var(--ws-muted)]">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function RefreshBar({ lastUpdated, refreshing, onRefresh }) {
  return (
    <div className="flex items-center gap-3 flex-wrap">
      {lastUpdated && (
        <span className="text-xs text-[var(--ws-muted)]">
          Last updated: {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </span>
      )}
      <button
        type="button"
        onClick={onRefresh}
        disabled={refreshing}
        className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-[var(--ws-border)] bg-[var(--ws-surface)] hover:bg-[var(--ws-raised)] disabled:opacity-60 px-3.5 py-2 text-xs font-medium text-[var(--ws-text)] cursor-pointer"
      >
        <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
        <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
      </button>
    </div>
  );
}

