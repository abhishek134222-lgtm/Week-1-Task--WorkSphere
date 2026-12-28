const TONE_MAP = {
  slate: 'bg-[#EEF2F7] text-[#3B5998] dark:bg-slate-800 dark:text-slate-200',
  blue: 'bg-[#EAF0F7] text-[#2B579A] dark:bg-blue-950/70 dark:text-blue-300',
  green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-300',
  amber: 'bg-amber-50 text-amber-600 dark:bg-amber-950/70 dark:text-amber-300',
};

export default function StatCard({ label, value, icon: Icon, tone = 'slate' }) {
  return (
    <div className="ws-card-stagger bg-[var(--ws-surface)] rounded-xl border border-[var(--ws-border)] shadow-xs px-4 py-3.5 sm:px-5 sm:py-4 flex items-center justify-between gap-3 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-sm">
      <div className="min-w-0">
        <p className="text-xs sm:text-sm font-medium text-[var(--ws-muted)] mb-1 truncate">{label}</p>
        <p className="text-2xl sm:text-3xl font-bold text-[var(--ws-text)] tracking-tight tabular-nums">
          {value}
        </p>
      </div>
      {Icon && (
        <div
          className={`h-10 w-10 rounded-lg flex items-center justify-center shrink-0 ${
            TONE_MAP[tone] || TONE_MAP.slate
          }`}
        >
          <Icon className="h-5 w-5" />
        </div>
      )}
    </div>
  );
}
