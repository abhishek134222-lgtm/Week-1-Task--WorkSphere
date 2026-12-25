import { useEffect, useState } from 'react';
import { Calendar, CheckCircle2, ClipboardList, Clock, User } from 'lucide-react';
import { dashboardApi, tasksApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/ui/StatCard';
import KanbanBoard from '../../components/KanbanBoard';
import Modal from '../../components/ui/Modal';

export default function EmployeeDashboard({ tasksOnly = false }) {
  const { user: currentUser } = useAuth();
  const [summary, setSummary] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedTask, setSelectedTask] = useState(null);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [summaryData, tasksData] = await Promise.all([
        tasksOnly ? Promise.resolve(null) : dashboardApi.summary(),
        tasksApi.list(),
      ]);
      setSummary(summaryData);
      setTasks(tasksData);
    } catch (err) {
      setError(err.message || 'Failed to load your tasks.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [tasksOnly]);

  async function handleStatusChange(taskId, nextStatus) {
    try {
      const updated = await tasksApi.updateStatus(taskId, nextStatus);
      if (selectedTask && selectedTask.id === taskId) {
        setSelectedTask(updated);
      }
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to update task status.');
    }
  }

  const completedCount = tasks.filter((t) => t.status === 'DONE').length;

  return (
    <div className="space-y-7">
      {!tasksOnly && (
        <div>
          <h1 className="text-3xl font-bold text-[#1E293B] tracking-tight">
            Welcome, {currentUser?.name}
          </h1>
          <span className="inline-block mt-2 px-3 py-0.5 rounded-full text-xs font-medium bg-[#EBF0F7] text-[#334155]">
            Employee
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {!tasksOnly && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <StatCard
            label="My Tasks"
            value={loading ? '—' : summary?.myTasks ?? tasks.length}
            icon={ClipboardList}
            tone="slate"
          />
          <StatCard
            label="Due Soon"
            value={loading ? '—' : summary?.dueSoonTasks ?? 0}
            icon={Clock}
            tone="amber"
          />
          <StatCard
            label="Completed"
            value={loading ? '—' : summary?.completedTasks ?? completedCount}
            icon={CheckCircle2}
            tone="green"
          />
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
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-400">
            Loading your tasks...
          </div>
        ) : (
          <KanbanBoard
            tasks={tasks}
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

            <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100">
              <div>
                <p className="text-xs text-slate-400 mb-1">Due Date</p>
                <p className="font-medium text-[#1E293B] inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-slate-400" />
                  {selectedTask.dueDate || 'Not set'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400 mb-1">Status</p>
                <select
                  value={selectedTask.status}
                  onChange={(e) => handleStatusChange(selectedTask.id, e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm bg-white focus:border-[#26344B] focus:outline-none"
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

