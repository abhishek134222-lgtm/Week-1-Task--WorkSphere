const TONE_MAP = {
  slate: 'bg-[#EEF2F7] text-[#3B5998]',
  blue: 'bg-[#EAF0F7] text-[#2B579A]',
  green: 'bg-emerald-50 text-emerald-600',
  amber: 'bg-amber-50 text-amber-600',
};

export default function StatCard({ label, value, icon: Icon, tone = 'slate' }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex items-center justify-between">
      <div>
        <p className="text-sm font-medium text-slate-500 mb-1.5">{label}</p>
        <p className="text-3xl font-bold text-[#1E293B] tracking-tight">{value}</p>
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

