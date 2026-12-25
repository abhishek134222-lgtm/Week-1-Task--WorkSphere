import { useEffect, useState } from 'react';
import { Calendar, Folder, Plus, Trash2 } from 'lucide-react';
import { projectsApi, teamsApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import Modal from '../../components/ui/Modal';

const STATUS_BADGES = {
  PLANNED: 'bg-slate-100 text-slate-700',
  ACTIVE: 'bg-blue-50 text-blue-700',
  COMPLETED: 'bg-emerald-50 text-emerald-700',
  ON_HOLD: 'bg-amber-50 text-amber-700',
};

const EMPTY_FORM = {
  name: '',
  description: '',
  teamId: '',
  dueDate: '',
  status: 'ACTIVE',
};

export default function ProjectsView() {
  const { user: currentUser } = useAuth();
  const canManage = currentUser?.role === 'ADMIN' || currentUser?.role === 'MANAGER';

  const [projects, setProjects] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [projectsData, teamsData] = await Promise.all([
        projectsApi.list(),
        canManage ? teamsApi.list() : Promise.resolve([]),
      ]);
      setProjects(projectsData);
      setTeams(teamsData);
    } catch (err) {
      setError(err.message || 'Failed to load projects.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function openCreate() {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      teamId: teams[0]?.id ? String(teams[0].id) : '',
    });
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(project) {
    setEditing(project);
    setForm({
      name: project.name,
      description: project.description || '',
      teamId: String(project.teamId),
      dueDate: project.dueDate || '',
      status: project.status,
    });
    setFormError('');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim() || !form.teamId) {
      setFormError('Project name and team are required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        teamId: Number(form.teamId),
        dueDate: form.dueDate || null,
        status: form.status,
      };
      if (editing) {
        await projectsApi.update(editing.id, payload);
      } else {
        await projectsApi.create(payload);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to save project.');
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(projectId) {
    if (!window.confirm('Delete this project and its tasks?')) return;
    try {
      await projectsApi.remove(projectId);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to delete project.');
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B]">Projects</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track project timelines, team ownership, and task completion.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#26344B] hover:bg-[#1E293B] text-white text-sm font-medium px-4 py-2.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>New Project</span>
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-400">
          Loading projects...
        </div>
      ) : projects.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-400">
          No projects found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {projects.map((p) => {
            const pct = p.totalTasks > 0 ? Math.round((p.completedTasks / p.totalTasks) * 100) : 0;
            return (
              <div
                key={p.id}
                className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-[#EEF2F7] text-[#26344B] flex items-center justify-center shrink-0">
                        <Folder className="h-4 w-4" />
                      </div>
                      <div>
                        <h3 className="font-semibold text-[#1E293B]">{p.name}</h3>
                        <p className="text-xs text-slate-500">
                          {p.teamName} • Manager: {p.managerName}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                        STATUS_BADGES[p.status] || STATUS_BADGES.ACTIVE
                      }`}
                    >
                      {p.status.replace('_', ' ')}
                    </span>
                  </div>

                  {p.description && (
                    <p className="text-sm text-slate-600 mt-2 line-clamp-2">{p.description}</p>
                  )}
                </div>

                <div className="space-y-3 pt-2 border-t border-slate-100">
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500 mb-1">
                      <span>
                        Progress ({p.completedTasks}/{p.totalTasks} tasks)
                      </span>
                      <span className="font-semibold text-[#1E293B]">{pct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#26344B] transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      Due: {p.dueDate || 'Not set'}
                    </span>
                    {canManage && (
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openEdit(p)}
                          className="font-medium text-[#1E293B] hover:underline cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(p.id)}
                          className="text-red-600 hover:text-red-700 cursor-pointer"
                          aria-label={`Delete ${p.name}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Project' : 'New Project'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#1E293B] mb-1">Project Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="e.g. Client Onboarding"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B] mb-1">Description</label>
            <textarea
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="Brief project overview..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#1E293B] mb-1">Team</label>
              <select
                value={form.teamId}
                onChange={(e) => setForm({ ...form, teamId: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
              >
                <option value="">Select team</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B] mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
              >
                <option value="PLANNED">Planned</option>
                <option value="ACTIVE">Active</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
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

          <div className="flex justify-end gap-3 pt-2">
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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

