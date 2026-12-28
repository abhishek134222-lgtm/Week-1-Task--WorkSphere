import { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  History,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { kudosApi, projectsApi, tasksApi, usersApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/ui/Modal';
import StatCard from '../../components/ui/StatCard';
import {
  EmptyState,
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

function getTimeBucket(completedAtStr) {
  if (!completedAtStr) return 'Older';
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const completed = new Date(`${completedAtStr}T00:00:00`);
  const diffDays = Math.floor((today - completed) / 86400000);
  if (diffDays <= 6) return 'This week';
  if (diffDays <= 13) return 'Last week';
  return 'Older';
}

function getTimeliness(task) {
  if (!task.dueDate || !task.completedAt) return '';
  return task.completedAt > task.dueDate ? 'Late' : 'On time';
}

export default function TaskHistoryPage() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const isManagerOrAdmin = currentUser?.role === 'MANAGER' || currentUser?.role === 'ADMIN';

  const [history, setHistory] = useState({
    content: [],
    page: 0,
    size: 20,
    totalElements: 0,
    totalPages: 0,
    completed: 0,
    onTime: 0,
    late: 0,
  });
  const [projects, setProjects] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState('');

  const [page, setPage] = useState(0);
  const [search, setSearch] = useState('');
  const [projectId, setProjectId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [sentKudosTaskIds, setSentKudosTaskIds] = useState(new Set());
  const [kudosTarget, setKudosTarget] = useState(null);
  const [kudosMessage, setKudosMessage] = useState('');
  const [kudosError, setKudosError] = useState('');
  const [sendingKudos, setSendingKudos] = useState(false);

  async function loadLookups() {
    try {
      const [projectsData, assigneesData, sentKudos] = await Promise.all([
        projectsApi.list(),
        isManagerOrAdmin ? usersApi.assignees() : Promise.resolve([]),
        isManagerOrAdmin ? kudosApi.sent().catch(() => []) : Promise.resolve([]),
      ]);
      setProjects(projectsData);
      setAssignees(assigneesData);
      setSentKudosTaskIds(new Set(sentKudos.map((k) => k.taskId)));
    } catch {
      // Lookups are optional enhancements; main history fetch reports errors
    }
  }

  async function loadHistory({ silent = false, targetPage = page } = {}) {
    if (!silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError('');
    try {
      const data = await tasksApi.history({
        page: targetPage,
        size: 20,
        search: search.trim(),
        projectId,
        assigneeId: isManagerOrAdmin ? assigneeId : '',
        from,
        to,
      });
      setHistory(data);
      setLastUpdated(new Date());
    } catch (err) {
      const msg = err.message || 'Failed to load task history.';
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
    loadLookups();
  }, []);

  useEffect(() => {
    loadHistory({ targetPage: page });
  }, [page, search, projectId, assigneeId, from, to]);

  const grouped = useMemo(() => {
    const groups = { 'This week': [], 'Last week': [], Older: [] };
    for (const task of history.content) {
      groups[getTimeBucket(task.completedAt)].push(task);
    }
    return groups;
  }, [history.content]);

  const hasFilters =
    search.trim() !== '' || projectId !== '' || assigneeId !== '' || from !== '' || to !== '';

  function clearFilters() {
    setPage(0);
    setSearch('');
    setProjectId('');
    setAssigneeId('');
    setFrom('');
    setTo('');
  }

  async function fetchAllFilteredTasks() {
    const allTasks = [];
    let currentPage = 0;
    let totalPages = 1;
    do {
      const res = await tasksApi.history({
        page: currentPage,
        size: 100,
        search: search.trim(),
        projectId,
        assigneeId: isManagerOrAdmin ? assigneeId : '',
        from,
        to,
      });
      allTasks.push(...res.content);
      totalPages = res.totalPages;
      currentPage += 1;
    } while (currentPage < totalPages);
    return allTasks;
  }

  async function handleExportCsv() {
    setExporting(true);
    try {
      const allTasks = await fetchAllFilteredTasks();
      const rows = [
        ['Task', 'Project', 'Assignee', 'Priority', 'Due Date', 'Completed Date', 'Timeliness'],
        ...allTasks.map((t) => [
          t.title,
          t.projectName,
          t.assignedToName || 'Unassigned',
          t.priority,
          t.dueDate || '',
          t.completedAt || '',
          getTimeliness(t),
        ]),
      ];
      const csv = rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `worksphere-task-history-${new Date().toISOString().slice(0, 10)}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      toast.success(`Exported ${allTasks.length} completed task(s).`);
    } catch (err) {
      toast.error(err.message || 'Failed to export task history.');
    } finally {
      setExporting(false);
    }
  }

  async function handleCopyWeeklySummary() {
    const thisWeekTasks = grouped['This week'];
    const lines = [
      `WorkSphere Weekly Summary (${new Date().toISOString().slice(0, 10)})`,
      `Completed: ${history.completed} | On time: ${history.onTime} | Late: ${history.late}`,
      '',
      ...(thisWeekTasks.length === 0
        ? ['No tasks completed this week.']
        : thisWeekTasks.map((t) => {
            const timeliness = getTimeliness(t);
            const suffix = timeliness ? ` — ${timeliness}` : '';
            return `- ${t.title} [${t.projectName}] (${t.assignedToName || 'Unassigned'})${suffix}`;
          })),
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      toast.success('Weekly summary copied to clipboard.');
    } catch {
      toast.error('Unable to copy to clipboard.');
    }
  }

  async function handleReopen(task) {
    if (!window.confirm(`Reopen "${task.title}" and move it back to To Do?`)) return;
    try {
      await tasksApi.updateStatus(task.id, 'TODO');
      toast.success(`Reopened "${task.title}".`);
      await loadHistory({ silent: true });
    } catch (err) {
      toast.error(err.message || 'Failed to reopen task.');
    }
  }

  async function handleSendKudos(e) {
    e.preventDefault();
    if (!kudosTarget) return;
    setKudosError('');
    const trimmed = kudosMessage.trim();
    if (!trimmed) {
      setKudosError('Please enter a short kudos message.');
      return;
    }
    if (trimmed.length > 200) {
      setKudosError('Kudos message must be 200 characters or less.');
      return;
    }
    setSendingKudos(true);
    try {
      await kudosApi.send({ taskId: kudosTarget.id, message: trimmed });
      setSentKudosTaskIds((prev) => new Set([...prev, kudosTarget.id]));
      toast.success(`Kudos sent to ${kudosTarget.assignedToName}.`);
      setKudosTarget(null);
      setKudosMessage('');
    } catch (err) {
      setKudosError(err.message || 'Failed to send kudos.');
    } finally {
      setSendingKudos(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B]">Task History</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Completed work archive, delivery timeliness, and weekly summaries.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <RefreshBar
            lastUpdated={lastUpdated}
            refreshing={refreshing}
            onRefresh={() => loadHistory({ silent: true })}
          />
          <button
            type="button"
            onClick={handleCopyWeeklySummary}
            disabled={loading}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 px-3.5 py-2 text-xs font-medium text-[#1E293B] cursor-pointer"
          >
            <Copy className="h-3.5 w-3.5" />
            <span>Copy weekly summary</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || exporting || history.totalElements === 0}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#26344B] hover:bg-[#1E293B] disabled:opacity-50 text-white text-xs font-medium px-4 py-2 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{exporting ? 'Exporting...' : 'Export CSV'}</span>
          </button>
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => loadHistory()} />}

      {loading ? (
        <SkeletonCards count={3} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <StatCard label="Completed" value={history.completed} icon={History} tone="slate" />
          <StatCard label="On Time" value={history.onTime} icon={CheckCircle2} tone="green" />
          <StatCard label="Late" value={history.late} icon={Clock} tone="amber" />
        </div>
      )}

      {/* Filters */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search history"
            value={search}
            onChange={(e) => {
              setPage(0);
              setSearch(e.target.value);
            }}
            placeholder="Search completed tasks..."
            className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-[#F8FAFC] pl-9 pr-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter history by project"
          value={projectId}
          onChange={(e) => {
            setPage(0);
            setProjectId(e.target.value);
          }}
          className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B]"
        >
          <option value="">All Projects</option>
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>

        {isManagerOrAdmin && (
          <select
            aria-label="Filter history by assignee"
            value={assigneeId}
            onChange={(e) => {
              setPage(0);
              setAssigneeId(e.target.value);
            }}
            className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B]"
          >
            <option value="">All Assignees</option>
            {assignees.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </select>
        )}

        <input
          type="date"
          aria-label="Completed from date"
          value={from}
          onChange={(e) => {
            setPage(0);
            setFrom(e.target.value);
          }}
          className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#1E293B]"
        />
        <input
          type="date"
          aria-label="Completed to date"
          value={to}
          onChange={(e) => {
            setPage(0);
            setTo(e.target.value);
          }}
          className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-[#1E293B]"
        />

        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {loading ? (
        <SkeletonRows rows={5} />
      ) : history.content.length === 0 ? (
        <EmptyState
          icon={History}
          title="No completed tasks found"
          description={
            hasFilters
              ? 'Try adjusting your filters or date range.'
              : 'Completed tasks will appear here automatically.'
          }
        />
      ) : (
        <div className="space-y-6">
          {['This week', 'Last week', 'Older'].map((bucket) => {
            const items = grouped[bucket];
            if (items.length === 0) return null;
            return (
              <section key={bucket} className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                    {bucket}
                  </h2>
                  <span className="text-xs font-medium text-slate-400">{items.length}</span>
                </div>
                <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
                  {items.map((task) => {
                    const timeliness = getTimeliness(task);
                    const canReopen = task.assignedToId === currentUser?.id;
                    const canSendKudos =
                      isManagerOrAdmin &&
                      task.assignedToId &&
                      task.assignedToId !== currentUser?.id;
                    const alreadySent = sentKudosTaskIds.has(task.id);
                    return (
                      <div
                        key={task.id}
                        className="p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-[#1E293B]">{task.title}</p>
                            {timeliness && (
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                  timeliness === 'Late'
                                    ? 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                                }`}
                              >
                                {timeliness}
                              </span>
                            )}
                            {alreadySent && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#EEF2F7] text-[#26344B]">
                                <Award className="h-3 w-3 text-amber-500" />
                                Kudos sent
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-slate-500">
                            {task.projectName} • {task.assignedToName || 'Unassigned'} • Completed{' '}
                            {task.completedAt || '—'}
                            {task.dueDate ? ` (Due ${task.dueDate})` : ''}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {canSendKudos && !alreadySent && (
                            <button
                              type="button"
                              onClick={() => {
                                setKudosTarget(task);
                                setKudosMessage('');
                                setKudosError('');
                              }}
                              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-[#1E293B] hover:bg-slate-50 cursor-pointer"
                            >
                              <Award className="h-3.5 w-3.5 text-amber-500" />
                              <span>Send Kudos</span>
                            </button>
                          )}
                          {canReopen && (
                            <button
                              type="button"
                              onClick={() => handleReopen(task)}
                              className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-[#1E293B] hover:bg-slate-50 cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Reopen</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {history.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <p className="text-xs text-slate-500">
                Page {history.page + 1} of {history.totalPages} ({history.totalElements} total)
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={history.page === 0}
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-[#1E293B] disabled:opacity-40 cursor-pointer"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={history.page + 1 >= history.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-[#1E293B] disabled:opacity-40 cursor-pointer"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <Modal
        open={Boolean(kudosTarget)}
        title={kudosTarget ? `Send Kudos to ${kudosTarget.assignedToName}` : 'Send Kudos'}
        onClose={() => setKudosTarget(null)}
      >
        {kudosTarget && (
          <form onSubmit={handleSendKudos} className="space-y-4">
            <p className="text-xs text-slate-500">
              Task: <span className="font-medium text-[#1E293B]">{kudosTarget.title}</span>
            </p>
            {kudosError && (
              <div className="rounded-lg border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-950/60 px-3 py-2 text-sm text-red-700 dark:text-red-200">
                {kudosError}
              </div>
            )}
            <div>
              <label htmlFor="kudos-msg" className="block text-sm font-medium text-[#1E293B] mb-1">
                Message (max 200 characters)
              </label>
              <textarea
                id="kudos-msg"
                rows={3}
                maxLength={200}
                value={kudosMessage}
                onChange={(e) => setKudosMessage(e.target.value)}
                placeholder="Great turnaround on this deliverable!"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              />
              <p className="text-[11px] text-slate-400 mt-1 text-right">
                {kudosMessage.trim().length}/200
              </p>
            </div>
            <div className="flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setKudosTarget(null)}
                className="min-h-[44px] rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sendingKudos}
                className="min-h-[44px] rounded-lg bg-[#26344B] hover:bg-[#1E293B] disabled:opacity-60 px-4 py-2 text-sm font-medium text-white cursor-pointer"
              >
                {sendingKudos ? 'Sending...' : 'Send Kudos'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

