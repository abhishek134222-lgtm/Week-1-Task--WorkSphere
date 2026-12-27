import { useEffect, useMemo, useState } from 'react';
import { Calendar, CheckCircle2, ClipboardList, Clock, User } from 'lucide-react';
import { dashboardApi, tasksApi } from '../../api/client';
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
import { DueThisWeekList, TaskDistributionCharts } from '../../components/DashboardInsights';

export default function EmployeeDashboard({ tasksOnly = false }) {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [tasks, setTasks] = useState([]);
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
      const [summaryData, tasksData] = await Promise.all([
        tasksOnly ? Promise.resolve(null) : dashboardApi.summary(),
        tasksApi.list(),
      ]);
      setSummary(summaryData);
      setTasks(tasksData);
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
          <TaskDistributionCharts tasks={tasks} />
          <DueThisWeekList tasks={tasks} onSelectTask={setSelectedTask} />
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
              <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-slate-100 text-slate-700">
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
