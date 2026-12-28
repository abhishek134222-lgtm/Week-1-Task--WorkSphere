import { useEffect, useMemo, useState } from 'react';
import { Award, Calendar, CheckCircle2, ClipboardList, Clock, Sparkles, User } from 'lucide-react';
import { dashboardApi, kudosApi, tasksApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatCard from '../../components/ui/StatCard';
import KanbanBoard from '../../components/KanbanBoard';
import Modal from '../../components/ui/Modal';
import {
  EmptyState,
  ErrorBanner,
  RefreshBar,
  SkeletonBoard,
  SkeletonCards,
} from '../../components/ui/StateBlocks';
import { DueThisWeekList, TaskDistributionCharts, isTaskOverdue } from '../../components/DashboardInsights';

const PRIORITY_ORDER = { HIGH: 0, MEDIUM: 1, LOW: 2 };

function pickNextTask(tasks) {
  const open = tasks.filter((t) => t.status !== 'DONE');
  if (open.length === 0) return null;

  const sorted = [...open].sort((a, b) => {
    const aOver = isTaskOverdue(a);
    const bOver = isTaskOverdue(b);
    if (aOver !== bOver) return aOver ? -1 : 1;

    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return a.dueDate.localeCompare(b.dueDate);
    }
    if (Boolean(a.dueDate) !== Boolean(b.dueDate)) {
      return a.dueDate ? -1 : 1;
    }

    return (PRIORITY_ORDER[a.priority] ?? 9) - (PRIORITY_ORDER[b.priority] ?? 9);
  });

  const chosen = sorted[0];
  let reason = `${chosen.priority} priority`;
  if (isTaskOverdue(chosen)) {
    reason = `Overdue (was due ${chosen.dueDate})`;
  } else if (chosen.dueDate) {
    reason = `Nearest due date (${chosen.dueDate})`;
  }
  return { task: chosen, reason };
}

export default function EmployeeDashboard({ tasksOnly = false }) {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [kudos, setKudos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState('');
  const [selectedTask, setSelectedTask] = useState(null);

  async function loadData({ silent = false } = {}) {
    if (!silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError('');
    try {
      const [summaryData, tasksData, kudosData] = await Promise.all([
        tasksOnly ? Promise.resolve(null) : dashboardApi.summary(),
        tasksApi.list(),
        tasksOnly ? Promise.resolve([]) : kudosApi.received().catch(() => []),
      ]);
      setSummary(summaryData);
      setTasks(tasksData);
      setKudos(kudosData);
      setLastUpdated(new Date());
    } catch (err) {
      const msg = err.message || 'Failed to load your tasks.';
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
  }, [tasksOnly]);

  async function handleStatusChange(taskId, nextStatus) {
    const previousTasks = tasks;
    const previousSelected = selectedTask;
    const todayIso = new Date().toISOString().slice(0, 10);

    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, status: nextStatus, completedAt: nextStatus === 'DONE' ? todayIso : null }
          : t
      )
    );
    if (selectedTask && selectedTask.id === taskId) {
      setSelectedTask((prev) => (prev ? { ...prev, status: nextStatus } : prev));
    }

    try {
      const updated = await tasksApi.updateStatus(taskId, nextStatus);
      toast.success('Task status updated.');
      if (selectedTask && selectedTask.id === taskId) {
        setSelectedTask(updated);
      }
      const [summaryData, tasksData] = await Promise.all([
        tasksOnly ? Promise.resolve(null) : dashboardApi.summary(),
        tasksApi.list(),
      ]);
      if (summaryData) setSummary(summaryData);
      setTasks(tasksData);
      setLastUpdated(new Date());
    } catch (err) {
      setTasks(previousTasks);
      setSelectedTask(previousSelected);
      toast.error(err.message || 'Failed to update task status.');
    }
  }

  const completedCount = tasks.filter((t) => t.status === 'DONE').length;

  const nextTaskRecommendation = useMemo(() => pickNextTask(tasks), [tasks]);

  const boardTasks = useMemo(() => {
    const cutoff = new Date();
    cutoff.setHours(0, 0, 0, 0);
    cutoff.setDate(cutoff.getDate() - 7);
    return tasks.filter((t) => {
      if (t.status !== 'DONE' || !t.completedAt) return true;
      return new Date(`${t.completedAt}T00:00:00`) >= cutoff;
    });
  }, [tasks]);

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        {!tasksOnly ? (
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B] tracking-tight">
              Welcome, {currentUser?.name}
            </h1>
            <span className="inline-block mt-2 px-3 py-0.5 rounded-full text-xs font-medium bg-[#EBF0F7] text-[#334155]">
              Employee
            </span>
          </div>
        ) : (
          <div>
            <h1 className="text-2xl font-bold text-[#1E293B]">My Tasks</h1>
            <p className="text-sm text-slate-500 mt-0.5">Track and update your assigned tasks.</p>
          </div>
        )}
        <RefreshBar
          lastUpdated={lastUpdated}
          refreshing={refreshing}
          onRefresh={() => loadData({ silent: true })}
        />
      </div>

      {error && <ErrorBanner message={error} onRetry={() => loadData()} />}

      {!tasksOnly &&
        (loading ? (
          <SkeletonCards count={3} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <StatCard
              label="My Tasks"
              value={summary?.myTasks ?? tasks.length}
              icon={ClipboardList}
              tone="slate"
            />
            <StatCard
              label="Due Soon"
              value={summary?.dueSoonTasks ?? 0}
              icon={Clock}
              tone="amber"
            />
            <StatCard
              label="Completed"
              value={summary?.completedTasks ?? completedCount}
              icon={CheckCircle2}
              tone="green"
            />
          </div>
        ))}

      {!tasksOnly && !loading && (
        <div className="space-y-5">
          {nextTaskRecommendation && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#26344B] dark:text-blue-300">
                  <Sparkles className="h-3.5 w-3.5" />
                  Next Task
                </p>
                <h3 className="text-base font-bold text-[#1E293B] truncate">
                  {nextTaskRecommendation.task.title}
                </h3>
                <p className="text-xs text-slate-500">
                  {nextTaskRecommendation.task.projectName} • Reason: {nextTaskRecommendation.reason}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedTask(nextTaskRecommendation.task)}
                className="min-h-[44px] rounded-lg bg-[#26344B] hover:bg-[#1E293B] text-white text-xs font-medium px-4 py-2 cursor-pointer shrink-0"
              >
                Open Task
              </button>
            </div>
          )}

          <TaskDistributionCharts tasks={tasks} />
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <DueThisWeekList tasks={tasks} onSelectTask={setSelectedTask} />

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#1E293B]">Received Kudos</h3>
                <Award className="h-4 w-4 text-amber-500" />
              </div>
              {kudos.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No kudos received yet. Completed tasks can receive recognition from your manager.
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {kudos.slice(0, 5).map((k) => (
                    <div key={k.id} className="py-2.5 space-y-1">
                      <p className="text-sm text-[#1E293B]">“{k.message}”</p>
                      <p className="text-xs text-slate-500">
                        From {k.senderName} • {k.taskTitle} ({k.projectName})
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[#1E293B]">Task board</h2>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-[#EBF0F7] text-[#334155]">
            <User className="h-3.5 w-3.5" />
            Assigned to me
          </span>
        </div>

        {loading ? (
          <SkeletonBoard />
        ) : boardTasks.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No active tasks"
            description="Tasks assigned to you or completed within the last 7 days appear here."
          />
        ) : (
          <KanbanBoard
            tasks={boardTasks}
            onStatusChange={handleStatusChange}
            onSelectTask={setSelectedTask}
            canChangeStatus
          />
        )}
      </section>

      <Modal
        open={Boolean(selectedTask)}
        title={selectedTask?.title || 'Task Details'}
        onClose={() => setSelectedTask(null)}
      >
        {selectedTask && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap gap-2">
              <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#EBF0F7] text-[#334155]">
                {selectedTask.projectName}
              </span>
              <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                Priority: {selectedTask.priority}
              </span>
            </div>

            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Description
              </p>
              <p className="text-slate-600 leading-relaxed">
                {selectedTask.description || 'No description provided.'}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <p className="text-xs text-slate-400 mb-1">Due Date</p>
                <p className="font-medium text-[#1E293B] inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  {selectedTask.dueDate || 'Not set'}
                </p>
              </div>
              <div>
                <label htmlFor="emp-task-status" className="block text-xs text-slate-400 mb-1">
                  Status
                </label>
                <select
                  id="emp-task-status"
                  value={selectedTask.status}
                  onChange={(e) => handleStatusChange(selectedTask.id, e.target.value)}
                  className="w-full min-h-[44px] rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm bg-white focus:border-[#26344B] focus:outline-none"
                >
                  <option value="TODO">To Do</option>
                  <option value="IN_PROGRESS">In Progress</option>
                  <option value="DONE">Done</option>
                </select>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
