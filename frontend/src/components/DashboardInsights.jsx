import { AlertCircle, Calendar } from 'lucide-react';

export function isTaskOverdue(task) {
  if (!task?.dueDate || task.status === 'DONE') return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${task.dueDate}T00:00:00`);
  return due < today;
}

export function isTaskDueThisWeek(task) {
  if (!task?.dueDate || task.status === 'DONE') return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekEnd = new Date(today);
  weekEnd.setDate(today.getDate() + 7);
  const due = new Date(`${task.dueDate}T00:00:00`);
  return due <= weekEnd;
}

export function TaskDistributionCharts({ tasks }) {
  const total = tasks.length;
  const statusItems = [
    { key: 'TODO', label: 'To Do', color: '#64748b', count: tasks.filter((t) => t.status === 'TODO').length },
    { key: 'IN_PROGRESS', label: 'In Progress', color: '#2563eb', count: tasks.filter((t) => t.status === 'IN_PROGRESS').length },
    { key: 'DONE', label: 'Done', color: '#059669', count: tasks.filter((t) => t.status === 'DONE').length },
  ];

  const priorityItems = [
    { key: 'HIGH', label: 'High', barClass: 'bg-amber-500', count: tasks.filter((t) => t.priority === 'HIGH').length },
    { key: 'MEDIUM', label: 'Medium', barClass: 'bg-[#26344B] dark:bg-blue-400', count: tasks.filter((t) => t.priority === 'MEDIUM').length },
    { key: 'LOW', label: 'Low', barClass: 'bg-slate-400', count: tasks.filter((t) => t.priority === 'LOW').length },
  ];

  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5">
        <h3 className="text-sm font-semibold text-[#1E293B] mb-4">Tasks by Status</h3>
        <div className="flex flex-wrap items-center gap-6">
          <svg width="96" height="96" viewBox="0 0 96 96" className="shrink-0" aria-label="Tasks by status chart">
            <circle cx="48" cy="48" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="12" />
            {total > 0 &&
              statusItems.map((item) => {
                const seg = (item.count / total) * circumference;
                const offset = -cumulative;
                cumulative += seg;
                if (seg <= 0) return null;
                return (
                  <circle
                    key={item.key}
                    cx="48"
                    cy="48"
                    r={radius}
                    fill="none"
                    stroke={item.color}
                    strokeWidth="12"
                    strokeDasharray={`${seg} ${circumference - seg}`}
                    strokeDashoffset={offset}
                    transform="rotate(-90 48 48)"
                  />
                );
              })}
            <text x="48" y="52" textAnchor="middle" className="fill-[#1E293B] dark:fill-slate-100 text-sm font-bold">
              {total}
            </text>
          </svg>
          <div className="flex-1 min-w-[160px] space-y-2.5">
            {statusItems.map((item) => {
              const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
              return (
                <div key={item.key} className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-2 text-slate-600">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                    {item.label}
                  </span>
                  <span className="font-semibold text-[#1E293B]">
                    {item.count} ({pct}%)
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3.5">
        <h3 className="text-sm font-semibold text-[#1E293B]">Tasks by Priority</h3>
        {priorityItems.map((item) => {
          const pct = total > 0 ? Math.round((item.count / total) * 100) : 0;
          return (
            <div key={item.key}>
              <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                <span>{item.label}</span>
                <span>
                  {item.count} ({pct}%)
                </span>
              </div>
              <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ws-bar-grow transition-[width] duration-300 ${item.barClass}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function DueThisWeekList({ tasks, onSelectTask }) {
  const dueTasks = tasks
    .filter(isTaskDueThisWeek)
    .sort((a, b) => (a.dueDate || '').localeCompare(b.dueDate || ''));

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-[#1E293B]">Due this week</h3>
        <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300">
          {dueTasks.length}
        </span>
      </div>
      {dueTasks.length === 0 ? (
        <p className="text-xs text-slate-500">No open tasks due in the next 7 days.</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {dueTasks.slice(0, 6).map((t) => {
            const overdue = isTaskOverdue(t);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onSelectTask && onSelectTask(t)}
                className="w-full min-h-[44px] py-2.5 flex items-center justify-between gap-3 text-left hover:bg-slate-50/70 dark:hover:bg-slate-800/50 rounded-lg px-2 -mx-2 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[#1E293B] truncate">{t.title}</p>
                  <p className="text-xs text-slate-500 truncate">
                    {t.projectName} • {t.assignedToName || 'Unassigned'}
                  </p>
                </div>
                <span
                  className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full shrink-0 ${
                    overdue
                      ? 'bg-red-50 text-red-700 dark:bg-red-950/70 dark:text-red-300'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                  }`}
                >
                  {overdue ? <AlertCircle className="h-3.5 w-3.5" /> : <Calendar className="h-3.5 w-3.5" />}
                  {overdue ? `Overdue (${t.dueDate})` : t.dueDate}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

