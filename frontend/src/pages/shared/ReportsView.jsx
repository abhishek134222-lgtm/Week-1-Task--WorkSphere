import { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Clock, Folder } from 'lucide-react';
import { dashboardApi } from '../../api/client';
import StatCard from '../../components/ui/StatCard';

export default function ReportsView() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    dashboardApi
      .summary()
      .then(setSummary)
      .catch((err) => setError(err.message || 'Failed to load reports.'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-400">
        Loading reports...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
        {error}
      </div>
    );
  }

  const totalTasks = (summary?.openTasks ?? 0) + (summary?.completedTasks ?? 0);
  const completionRate =
    totalTasks > 0 ? Math.round(((summary?.completedTasks ?? 0) / totalTasks) * 100) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1E293B]">Reports</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Real-time project progress, task distribution, and deadline health.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        <StatCard label="Projects" value={summary?.totalProjects ?? 0} icon={Folder} tone="slate" />
        <StatCard label="Open Tasks" value={summary?.openTasks ?? 0} icon={BarChart3} tone="blue" />
        <StatCard label="Due Soon (7d)" value={summary?.dueSoonTasks ?? 0} icon={Clock} tone="amber" />
        <StatCard
          label="Completion Rate"
          value={`${completionRate}%`}
          icon={CheckCircle2}
          tone="green"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#1E293B]">Tasks by Status</h2>
          {['TODO', 'IN_PROGRESS', 'DONE'].map((status) => {
            const count = summary?.tasksByStatus?.[status] ?? 0;
            const pct = totalTasks > 0 ? Math.round((count / totalTasks) * 100) : 0;
            const barColor =
              status === 'DONE'
                ? 'bg-emerald-600'
                : status === 'IN_PROGRESS'
                  ? 'bg-blue-600'
                  : 'bg-slate-500';
            return (
              <div key={status}>
                <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                  <span>{status.replace('_', ' ')}</span>
                  <span>
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-4">
          <h2 className="text-base font-semibold text-[#1E293B]">Tasks by Priority</h2>
          {['HIGH', 'MEDIUM', 'LOW'].map((priority) => {
            const count = summary?.tasksByPriority?.[priority] ?? 0;
            const pct = totalTasks > 0 ? Math.round((count / totalTasks) * 100) : 0;
            const barColor =
              priority === 'HIGH'
                ? 'bg-amber-500'
                : priority === 'MEDIUM'
                  ? 'bg-[#26344B]'
                  : 'bg-slate-400';
            return (
              <div key={priority}>
                <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                  <span>{priority}</span>
                  <span>
                    {count} ({pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                  <div className={`h-full rounded-full ${barColor}`} style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-[#1E293B]">Project Completion Summary</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-500">
                <th className="py-3 px-5">Project</th>
                <th className="py-3 px-5">Team</th>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5">Tasks Completed</th>
                <th className="py-3 px-5">Due Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {(summary?.projectProgress || []).map((p) => (
                <tr key={p.id}>
                  <td className="py-3.5 px-5 font-medium text-[#1E293B]">{p.name}</td>
                  <td className="py-3.5 px-5 text-slate-500">{p.teamName}</td>
                  <td className="py-3.5 px-5 text-slate-600">{p.status.replace('_', ' ')}</td>
                  <td className="py-3.5 px-5 text-slate-600">
                    {p.completedTasks} / {p.totalTasks}
                  </td>
                  <td className="py-3.5 px-5 text-slate-500">{p.dueDate || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

