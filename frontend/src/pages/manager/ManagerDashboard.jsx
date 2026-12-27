import { useEffect, useState } from 'react';
import { CheckCircle2, ClipboardList, Folder, Plus, Trash2 } from 'lucide-react';
import { dashboardApi, projectsApi, tasksApi, teamsApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/ui/StatCard';
import KanbanBoard from '../../components/KanbanBoard';
import Modal from '../../components/ui/Modal';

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
  const [summary, setSummary] = useState(null);
  const [tasks, setTasks] = useState([]);
  const [projects, setProjects] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState(null);
  const [form, setForm] = useState(EMPTY_TASK);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [summaryData, tasksData, projectsData, teamsData] = await Promise.all([
        tasksOnly ? Promise.resolve(null) : dashboardApi.summary(),
        tasksApi.list(),
        projectsApi.list(),
        teamsApi.list(),
      ]);
      setSummary(summaryData);
      setTasks(tasksData);
      setProjects(projectsData);
      setTeams(teamsData);
    } catch (err) {
      setError(err.message || 'Failed to load manager workspace.');
    } finally {
      setLoading(false);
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
    try {
      await tasksApi.updateStatus(taskId, nextStatus);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to update task status.');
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
      } else {
        await tasksApi.create(payload);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to save task.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTask() {
    if (!editingTask) return;
    if (!window.confirm('Delete this task?')) return;
    try {
      await tasksApi.remove(editingTask.id);
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to delete task.');
    }
  }

  const openTasksCount = tasks.filter((t) => t.status !== 'DONE').length;
  const completedCount = tasks.filter((t) => t.status === 'DONE').length;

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

  return (
    <div className="space-y-7">
      {!tasksOnly && (
        <div>
          <h1 className="text-3xl font-bold text-[#1E293B] tracking-tight">
            Welcome, {currentUser?.name}
          </h1>
          <span className="inline-block mt-2 px-3 py-0.5 rounded-full text-xs font-medium bg-[#EBF0F7] text-[#334155]">
            Manager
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
            label="Projects"
            value={loading ? '—' : summary?.totalProjects ?? projects.length}
            icon={Folder}
            tone="slate"
          />
          <StatCard
            label="Open Tasks"
            value={loading ? '—' : summary?.openTasks ?? openTasksCount}
            icon={ClipboardList}
            tone="blue"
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
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-[#26344B] hover:bg-[#1E293B] text-white text-sm font-medium px-4 py-2.5 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Create Task</span>
          </button>
        </div>

        {loading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-400">
            Loading task board...
          </div>
        ) : (
          <KanbanBoard
            tasks={tasks}
            onStatusChange={handleStatusChange}
            onSelectTask={openEditModal}
            canChangeStatus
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
            <label className="block text-sm font-medium text-[#1E293B] mb-1">Task Title</label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="e.g. Review onboarding copy"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B] mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="Task details and acceptance criteria..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#1E293B] mb-1">Project</label>
              <select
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
                    assignedToId: keepAssignee ? form.assignedToId : '',
                  });
                }}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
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
              <label className="block text-sm font-medium text-[#1E293B] mb-1">Assign To</label>
              <select
                value={form.assignedToId}
                onChange={(e) => setForm({ ...form, assignedToId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
              >
                <option value="">Unassigned</option>
                {validAssignees.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#1E293B] mb-1">Status</label>
              {(() => {
                const canEditStatus = Boolean(
                  editingTask && editingTask.assignedToId && editingTask.assignedToId === currentUser?.id
                );
                return (
                  <>
                    <select
                      value={editingTask ? form.status : 'TODO'}
                      disabled={!canEditStatus}
                      onChange={(e) => setForm({ ...form, status: e.target.value })}
                      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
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
              <label className="block text-sm font-medium text-[#1E293B] mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
              >
                <option value="LOW">Low</option>
                <option value="MEDIUM">Medium</option>
                <option value="HIGH">High</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B] mb-1">Due Date</label>
              <input
                type="date"
                value={form.dueDate}
                onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            {editingTask ? (
              <button
                type="button"
                onClick={handleDeleteTask}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-red-600 hover:text-red-700 cursor-pointer"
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
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-[#26344B] hover:bg-[#1E293B] disabled:opacity-60 px-4 py-2 text-sm font-medium text-white cursor-pointer"
              >
                {saving ? 'Saving...' : editingTask ? 'Save Task' : 'Create Task'}
              </button>
            </div>
          </div>
        </form>
      </Modal>
    </div>
  );
}

