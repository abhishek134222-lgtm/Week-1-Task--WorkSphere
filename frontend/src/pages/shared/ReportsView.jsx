import { useEffect, useState } from 'react';
import { BarChart3, CheckCircle2, Clock, Download, Folder } from 'lucide-react';
import { dashboardApi } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import StatCard from '../../components/ui/StatCard';
import {
  ErrorBanner,
  RefreshBar,
  SkeletonCards,
  SkeletonRows,
} from '../../components/ui/StateBlocks';

function escapeCsvCell(value) {
  let str = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

export default function ReportsView() {
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState('');

  async function loadData({ silent = false } = {}) {
    if (!silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError('');
    try {
      const data = await dashboardApi.summary();
      setSummary(data);
      setLastUpdated(new Date());
    } catch (err) {
      const msg = err.message || 'Failed to load reports.';
      if (!silent) {
        setError(msg);
      } else {
        toast.error(msg);
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function exportCsv() {
    if (!summary) return;
    const rows = [
      ['Project', 'Team', 'Manager', 'Status', 'Completed Tasks', 'Total Tasks', 'Due Date'],
      ...(summary.projectProgress || []).map((p) => [
        p.name,
        p.teamName,
        p.managerName,
        p.status,
        p.completedTasks,
        p.totalTasks,
        p.dueDate || '',
      ]),
    ];
    const csvContent = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `worksphere-report-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast.success('Report exported as CSV.');
  }

  const totalTasks = (summary?.openTasks ?? 0) + (summary?.completedTasks ?? 0);
  const completionRate =
    totalTasks > 0 ? Math.round(((summary?.completedTasks ?? 0) / totalTasks) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B]">Reports</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Real-time project progress, task distribution, and deadline health.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <RefreshBar
            lastUpdated={lastUpdated}
            refreshing={refreshing}
            onRefresh={() => loadData({ silent: true })}
          />
          <button
            type="button"
            onClick={exportCsv}
            disabled={loading || !summary}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#26344B] hover:bg-[#1E293B] disabled:opacity-50 text-white text-xs font-medium px-4 py-2 cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => loadData()} />}

      {loading ? (
        <div className="space-y-5">
          <SkeletonCards count={4} />
          <SkeletonRows rows={4} />
        </div>
      ) : (
        <>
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
                    <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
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
                      ? 'bg-[#26344B] dark:bg-blue-400'
                      : 'bg-slate-400';
                return (
                  <div key={priority}>
                    <div className="flex justify-between text-xs font-medium text-slate-600 mb-1">
                      <span>{priority}</span>
                      <span>
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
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
                      <td className="py-3.5 px-5 font-medium text-[#1E293B] whitespace-nowrap">{p.name}</td>
                      <td className="py-3.5 px-5 text-slate-500 whitespace-nowrap">{p.teamName}</td>
                      <td className="py-3.5 px-5 text-slate-600 whitespace-nowrap">{p.status.replace('_', ' ')}</td>
                      <td className="py-3.5 px-5 text-slate-600 whitespace-nowrap">
                        {p.completedTasks} / {p.totalTasks}
                      </td>
                      <td className="py-3.5 px-5 text-slate-500 whitespace-nowrap">{p.dueDate || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
