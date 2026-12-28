import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, ClipboardList, Folder, Plus, Presentation, Trash2, UsersRound } from 'lucide-react';
import { dashboardApi, projectsApi, tasksApi, teamsApi, usersApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatCard from '../../components/ui/StatCard';
import KanbanBoard from '../../components/KanbanBoard';
import Modal from '../../components/ui/Modal';
import MeetingMode from '../../components/MeetingMode';
import {
  EmptyState,
  ErrorBanner,
  RefreshBar,
  SkeletonBoard,
  SkeletonCards,
} from '../../components/ui/StateBlocks';
import {
  DueThisWeekList,
  TaskDistributionCharts,
  isTaskOverdue,
} from '../../components/DashboardInsights';

function getLocalTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const EMPTY_TASK = {
  title: '',
  description: '',
  status: 'TODO',
  priority: 'MEDIUM',
  dueDate: '',
  projectId: '',
  assignedToId: '',
};

export default function ManagerDashboard({ tasksOnly = false }) {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [teams, setTeams] = useState([]);
  const [workloads, setWorkloads] = useState([]);
  const [meetingOpen, setMeetingOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [form, setForm] = useState(EMPTY_TASK);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadData({ silent = false } = {}) {
    if (!silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError('');
    try {
      const [summaryData, tasksData, projectsData, teamsData, workloadData] = await Promise.all([
        tasksOnly ? Promise.resolve(null) : dashboardApi.summary(),
        tasksApi.list(),
        projectsApi.list(),
        teamsApi.list(),
        usersApi.workload().catch(() => []),
      ]);
      setSummary(summaryData);
      setTasks(tasksData);
      setProjects(projectsData);
      setTeams(teamsData);
      setWorkloads(workloadData);
      setLastUpdated(new Date());
    } catch (err) {
      const msg = err.message || 'Failed to load manager workspace.';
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

  function openCreateModal() {
    setEditingTask(null);
    setForm({
      ...EMPTY_TASK,
      projectId: projects[0]?.id ? String(projects[0].id) : '',
    });
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(task) {
    setEditingTask(task);
    setForm({
      title: task.title,
      description: task.description || '',
      status: task.status,
      priority: task.priority,
      dueDate: task.dueDate || '',
      projectId: String(task.projectId),
      assignedToId: task.assignedToId ? String(task.assignedToId) : '',
    });
    setFormError('');
    setModalOpen(true);
  }

  async function handleStatusChange(taskId, nextStatus) {
    const previousTasks = tasks;
    const todayIso = new Date().toISOString().slice(0, 10);
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? { ...t, status: nextStatus, completedAt: nextStatus === 'DONE' ? todayIso : null }
          : t
      )
    );
    try {
      await tasksApi.updateStatus(taskId, nextStatus);
      toast.success('Task status updated.');
      const [summaryData, tasksData] = await Promise.all([
        tasksOnly ? Promise.resolve(null) : dashboardApi.summary(),
        tasksApi.list(),
      ]);
      if (summaryData) setSummary(summaryData);
      setTasks(tasksData);
      setLastUpdated(new Date());
    } catch (err) {
      setTasks(previousTasks);
      toast.error(err.message || 'Failed to update task status.');
    }
  }

  async function handleSaveTask(e) {
    e.preventDefault();
    setFormError('');
    if (!form.title.trim()) {
      setFormError('Task title is required.');
      return;
    }
    if (!form.projectId) {
      setFormError('Please select a project.');
      return;
    }
    const todayIso = getLocalTodayIso();
    if (form.dueDate && form.dueDate < todayIso && form.dueDate !== (editingTask?.dueDate || '')) {
      setFormError('Due date cannot be in the past.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        status: editingTask ? form.status : 'TODO',
        priority: form.priority,
        dueDate: form.dueDate || null,
        projectId: Number(form.projectId),
        assignedToId: form.assignedToId ? Number(form.assignedToId) : null,
      };
      if (editingTask) {
        await tasksApi.update(editingTask.id, payload);
        toast.success('Task updated.');
      } else {
        await tasksApi.create(payload);
        toast.success('Task created.');
      }
      setModalOpen(false);
      await loadData({ silent: true });
    } catch (err) {
      setFormError(err.message || 'Failed to save task.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTask() {
    if (!editingTask) return;
    if (!window.confirm('Delete this task? This cannot be undone.')) return;
    try {
      await tasksApi.remove(editingTask.id);
      toast.success('Task deleted.');
      setModalOpen(false);
      await loadData({ silent: true });
    } catch (err) {
      setFormError(err.message || 'Failed to delete task.');
    }
  }

  const openTasksCount = tasks.filter((t) => t.status !== 'DONE').length;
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

  const teamWorkload = useMemo(() => {
    const memberMap = new Map();
    for (const team of teams) {
      for (const m of team.members || []) {
        if (!memberMap.has(m.id)) {
          memberMap.set(m.id, { id: m.id, name: m.name, open: 0, overdue: 0 });
        }
      }
    }
    for (const t of tasks) {
      if (!t.assignedToId || t.status === 'DONE') continue;
      if (!memberMap.has(t.assignedToId)) {
        memberMap.set(t.assignedToId, {
          id: t.assignedToId,
          name: t.assignedToName || `User #${t.assignedToId}`,
          open: 0,
          overdue: 0,
        });
      }
      const entry = memberMap.get(t.assignedToId);
      entry.open += 1;
      if (isTaskOverdue(t)) {
        entry.overdue += 1;
      }
    }
    return Array.from(memberMap.values()).sort((a, b) => b.open - a.open);
  }, [teams, tasks]);

  function getValidAssigneesForProject(projectId) {
    const project = projects.find((p) => String(p.id) === String(projectId));
    if (!project) return [];
    const team = teams.find((t) => t.id === project.teamId);
    const byId = new Map();
    if (team) {
      for (const m of team.members || []) {
        if (m.active) {
          byId.set(m.id, { id: m.id, name: m.name });
        }
      }
      if (team.managerId && !byId.has(team.managerId)) {
        byId.set(team.managerId, { id: team.managerId, name: team.managerName });
      }
    } else if (project.managerId) {
      byId.set(project.managerId, { id: project.managerId, name: project.managerName });
    }
    if (
      editingTask &&
      editingTask.assignedToId &&
      String(editingTask.projectId) === String(projectId) &&
      !byId.has(editingTask.assignedToId)
    ) {
      byId.set(editingTask.assignedToId, {
        id: editingTask.assignedToId,
        name: editingTask.assignedToName || `User #${editingTask.assignedToId}`,
      });
    }
    return Array.from(byId.values());
  }

  const validAssignees = getValidAssigneesForProject(form.projectId);

  const workloadByUserId = useMemo(() => {
    const map = new Map();
    for (const w of workloads) {
      map.set(w.userId, w);
    }
    return map;
  }, [workloads]);

  const selectedWorkload = form.assignedToId
    ? workloadByUserId.get(Number(form.assignedToId))
    : null;

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        {!tasksOnly ? (
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B] tracking-tight">
              Welcome, {currentUser?.name}
            </h1>
            <span className="inline-block mt-2 px-3 py-0.5 rounded-full text-xs font-medium bg-[#EBF0F7] text-[#334155]">
              Manager
            </span>
          </div>
        ) : (
          <div>
            <h1 className="text-2xl font-bold text-[#1E293B]">Tasks</h1>
            <p className="text-sm text-slate-500 mt-0.5">Manage and track team tasks.</p>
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
              label="Projects"
              value={summary?.totalProjects ?? projects.length}
              icon={Folder}
              tone="slate"
            />
            <StatCard
              label="Open Tasks"
              value={summary?.openTasks ?? openTasksCount}
              icon={ClipboardList}
              tone="blue"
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
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <DueThisWeekList tasks={tasks} onSelectTask={openEditModal} />

            <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#1E293B]">Team Workload</h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMeetingOpen(true)}
                    className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 px-3 py-1.5 text-xs font-medium text-[#1E293B] cursor-pointer"
                  >
                    <Presentation className="h-3.5 w-3.5" />
                    <span>Meeting Mode</span>
                  </button>
                  <UsersRound className="h-4 w-4 text-slate-400 hidden sm:block" />
                </div>
              </div>
              {teamWorkload.length === 0 ? (
                <p className="text-xs text-slate-500">No team members found.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {teamWorkload.map((member) => (
                    <div
                      key={member.id}
                      className="py-2.5 flex items-center justify-between gap-3 text-sm"
                    >
                      <span className="font-medium text-[#1E293B] truncate">{member.name}</span>
                      <div className="flex items-center gap-2 shrink-0 text-xs">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#EEF2F7] text-[#1E293B] font-medium">
                          {member.open} open
                        </span>
                        {member.overdue > 0 && (
                          <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 font-semibold">
                            {member.overdue} overdue
                          </span>
                        )}
                      </div>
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
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#26344B] hover:bg-[#1E293B] text-white text-sm font-medium px-4 py-2.5 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Create Task</span>
          </button>
        </div>

        {loading ? (
          <SkeletonBoard />
        ) : boardTasks.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="No active tasks"
            description="Create a task or check Task History for older completed work."
          />
        ) : (
          <KanbanBoard
            tasks={boardTasks}
            onStatusChange={handleStatusChange}
            onSelectTask={openEditModal}
            canChangeStatus
            showAssigneeFilter
          />
        )}
      </section>

      <Modal
        open={modalOpen}
        title={editingTask ? 'Edit Task' : 'Create Task'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSaveTask} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="task-title" className="block text-sm font-medium text-[#1E293B] mb-1">
              Task Title
            </label>
            <input
              id="task-title"
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="e.g. Review onboarding copy"
            />
          </div>

          <div>
            <label htmlFor="task-desc" className="block text-sm font-medium text-[#1E293B] mb-1">
              Description
            </label>
            <textarea
              id="task-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="Task details and acceptance criteria..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="task-project" className="block text-sm font-medium text-[#1E293B] mb-1">
                Project
              </label>
              <select
                id="task-project"
                value={form.projectId}
                onChange={(e) => {
                  const nextProjectId = e.target.value;
                  const nextValid = getValidAssigneesForProject(nextProjectId);
                  const keepAssignee = nextValid.some(
                    (u) => String(u.id) === String(form.assignedToId)
                  );
                  setForm({
                    ...form,
                    projectId: nextProjectId,
                    assignedToId: editingTask?.status === 'DONE' || keepAssignee ? form.assignedToId : '',
                  });
                }}
                className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
              >
                <option value="">Select project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="task-assignee" className="block text-sm font-medium text-[#1E293B] mb-1">
                Assign To
              </label>
              <select
                id="task-assignee"
                value={form.assignedToId}
                disabled={editingTask?.status === 'DONE'}
                onChange={(e) => setForm({ ...form, assignedToId: e.target.value })}
                className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
              >
                <option value="">Unassigned</option>
                {validAssignees.map((u) => {
                  const w = workloadByUserId.get(u.id);
                  const suffix = w
                    ? ` (${w.openTasks} open, ${w.overdueTasks} overdue — ${w.level})`
                    : '';
                  return (
                    <option key={u.id} value={u.id}>
                      {u.name}
                      {suffix}
                    </option>
                  );
                })}
              </select>
              {editingTask?.status === 'DONE' && (
                <p className="text-[11px] text-slate-400 mt-1">
                  Completed tasks cannot be reassigned or unassigned. The assignee must reopen it first.
                </p>
              )}
              {selectedWorkload && (
                <p
                  className={`mt-1.5 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                    selectedWorkload.level === 'GREEN'
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                      : selectedWorkload.level === 'RED'
                        ? 'bg-red-50 text-red-700 dark:bg-red-950/70 dark:text-red-300'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                  }`}
                >
                  Workload: {selectedWorkload.openTasks} open, {selectedWorkload.overdueTasks} overdue (
                  {selectedWorkload.level})
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="task-status" className="block text-sm font-medium text-[#1E293B] mb-1">
                Status
              </label>
              {(() => {
                const canEditStatus = Boolean(
                  editingTask && editingTask.assignedToId && editingTask.assignedToId === currentUser?.id
                );
                return (
                  <>
                    <select
                      id="task-status"
                      value={editingTask ? form.status : 'TODO'}
                      disabled={!canEditStatus}
                      onChange={(e) => setForm({ ...form, status: e.target.value })}
                      className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
                    >
                      <option value="TODO">To Do</option>
                      <option value="IN_PROGRESS">In Progress</option>
                      <option value="DONE">Done</option>
                    </select>
                    {!canEditStatus && (
                      <p className="text-[11px] text-slate-400 mt-1">
                        {editingTask
                          ? 'Only the assigned user can change task status.'
                          : 'New tasks start as To Do.'}
                      </p>
                    )}
                  </>
                );
              })()}
            </div>

            <div>
              <label htmlFor="task-priority" className="block text-sm font-medium text-[#1E293B] mb-1">
                Priority
              </label>
              <select
                id="task-priority"
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>

            <div>
              <label htmlFor="task-due" className="block text-sm font-medium text-[#1E293B] mb-1">
                Due Date
              </label>
              <input
                id="task-due"
                type="date"
                min={editingTask?.dueDate && editingTask.dueDate < getLocalTodayIso() ? undefined : getLocalTodayIso()}
                value={form.dueDate}
                disabled={editingTask?.status === 'DONE'}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
              />
              {editingTask?.status === 'DONE' && (
                <p className="text-[11px] text-slate-400 mt-1">
                  Completed tasks cannot change due date. Reopen it first.
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            {editingTask ? (
              <button
                type="button"
                disabled={editingTask.status === 'DONE'}
                title={editingTask.status === 'DONE' ? 'Completed tasks cannot be deleted.' : 'Delete task'}
                onClick={handleDeleteTask}
                className="min-h-[44px] inline-flex items-center gap-1.5 text-sm font-medium text-red-600 hover:text-red-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                <span>Delete</span>
              </button>
            ) : (
              <span />
            )}

            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="min-h-[44px] rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded-lg bg-[#26344B] hover:bg-[#1E293B] disabled:opacity-60 px-4 py-2 text-sm font-medium text-white cursor-pointer"
              >
                {saving ? 'Saving...' : editingTask ? 'Save Task' : 'Create Task'}
              </button>
            </div>
          </div>
        </form>
      </Modal>

      <MeetingMode
        open={meetingOpen}
        onClose={() => setMeetingOpen(false)}
        members={teamWorkload}
        tasks={tasks}
      />
    </div>
  );
}
