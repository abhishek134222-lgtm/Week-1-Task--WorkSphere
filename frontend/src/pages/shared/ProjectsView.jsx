import { useEffect, useMemo, useState } from 'react';
import { Calendar, Copy, Eye, Folder, Plus, Search, Trash2, X } from 'lucide-react';
import { projectsApi, tasksApi, teamsApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/ui/Modal';
import {
  EmptyState,
  ErrorBanner,
  RefreshBar,
  SkeletonRows,
} from '../../components/ui/StateBlocks';

const STATUS_BADGES = {
  PLANNED: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  ACTIVE: 'bg-blue-50 text-blue-700 dark:bg-blue-950/70 dark:text-blue-300',
  COMPLETED: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
  ON_HOLD: 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
};

const EMPTY_FORM = {
  name: '',
  description: '',
  teamId: '',
  dueDate: '',
  status: 'ACTIVE',
};

function getLocalTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function ProjectsView() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const canManage = currentUser?.role === 'ADMIN' || currentUser?.role === 'MANAGER';

  const [projects, setProjects] = useState([]);
  const [teams, setTeams] = useState([]);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteConfirmName, setDeleteConfirmName] = useState('');
  const [deletingProject, setDeletingProject] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [teamFilter, setTeamFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [detailProject, setDetailProject] = useState(null);
  const [detailTasks, setDetailTasks] = useState([]);
  const [detailMembers, setDetailMembers] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);

  async function loadData({ silent = false } = {}) {
    if (!silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError('');
    try {
      const [projectsData, teamsData] = await Promise.all([
        projectsApi.list(),
        canManage ? teamsApi.list() : Promise.resolve([]),
      ]);
      setProjects(projectsData);
      setTeams(teamsData);
      setLastUpdated(new Date());
    } catch (err) {
      const msg = err.message || 'Failed to load projects.';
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

  const teamOptions = useMemo(() => {
    const map = new Map();
    for (const p of projects) {
      if (p.teamId && !map.has(String(p.teamId))) {
        map.set(String(p.teamId), p.teamName);
      }
    }
    return Array.from(map.entries());
  }, [projects]);

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return projects.filter((p) => {
      if (
        q &&
        !p.name.toLowerCase().includes(q) &&
        !(p.teamName || '').toLowerCase().includes(q) &&
        !(p.description || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusFilter !== 'ALL' && p.status !== statusFilter) return false;
      if (teamFilter !== 'ALL' && String(p.teamId) !== teamFilter) return false;
      return true;
    });
  }, [projects, search, statusFilter, teamFilter]);

  const hasFilters = search.trim() !== '' || statusFilter !== 'ALL' || teamFilter !== 'ALL';

  function openCreate() {
    setEditing(null);
    setForm({
      ...EMPTY_FORM,
      teamId: '',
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

  async function openDetail(project) {
    setDetailProject(project);
    setDetailTasks([]);
    setDetailMembers([]);
    setDetailLoading(true);
    try {
      const [tasksData, membersData] = await Promise.all([
        tasksApi.list(project.id),
        teamsApi.members(project.teamId).catch(() => []),
      ]);
      setDetailTasks(tasksData);
      setDetailMembers(membersData);
    } catch (err) {
      toast.error(err.message || 'Failed to load project details.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim() || !form.teamId) {
      setFormError('Project name and team are required.');
      return;
    }
    const todayIso = getLocalTodayIso();
    if (form.dueDate && form.dueDate < todayIso && form.dueDate !== (editing?.dueDate || '')) {
      setFormError('Due date cannot be in the past.');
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
        toast.success('Project updated.');
      } else {
        await projectsApi.create(payload);
        toast.success('Project created.');
      }
      setModalOpen(false);
      await loadData({ silent: true });
    } catch (err) {
      setFormError(err.message || 'Failed to save project.');
    } finally {
      setSaving(false);
    }
  }

  async function executeDelete(projectId) {
    setDeletingProject(true);
    try {
      await projectsApi.remove(projectId);
      toast.success('Project deleted.');
      if (detailProject?.id === projectId) {
        setDetailProject(null);
      }
      setDeleteTarget(null);
      setDeleteConfirmName('');
      await loadData({ silent: true });
    } catch (err) {
      toast.error(err.message || 'Failed to delete project.');
    } finally {
      setDeletingProject(false);
    }
  }

  function handleDelete(project) {
    if ((project.completedTasks || 0) > 0) {
      setDeleteTarget(project);
      setDeleteConfirmName('');
      return;
    }
    if (!window.confirm('Delete this project and all of its tasks? This cannot be undone.')) return;
    executeDelete(project.id);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B]">Projects</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Track project timelines, team ownership, and task completion.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <RefreshBar
            lastUpdated={lastUpdated}
            refreshing={refreshing}
            onRefresh={() => loadData({ silent: true })}
          />
          {canManage && (
            <button
              type="button"
              onClick={openCreate}
              className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#26344B] hover:bg-[#1E293B] text-white text-sm font-medium px-4 py-2.5 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>New Project</span>
            </button>
          )}
        </div>
      </div>

      {error && <ErrorBanner message={error} onRetry={() => loadData()} />}

      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search projects"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects..."
            className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-[#F8FAFC] pl-9 pr-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by project status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B]"
        >
          <option value="ALL">All Statuses</option>
          <option value="PLANNED">Planned</option>
          <option value="ACTIVE">Active</option>
          <option value="ON_HOLD">On Hold</option>
          <option value="COMPLETED">Completed</option>
        </select>

        {teamOptions.length > 1 && (
          <select
            aria-label="Filter by team"
            value={teamFilter}
            onChange={(e) => setTeamFilter(e.target.value)}
            className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B]"
          >
            <option value="ALL">All Teams</option>
            {teamOptions.map(([id, tName]) => (
              <option key={id} value={id}>
                {tName}
              </option>
            ))}
          </select>
        )}

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setStatusFilter('ALL');
              setTeamFilter('ALL');
            }}
            className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>Clear</span>
          </button>
        )}
      </div>

      {loading ? (
        <SkeletonRows rows={3} />
      ) : filteredProjects.length === 0 ? (
        <EmptyState
          icon={Folder}
          title="No projects found"
          description={hasFilters ? 'Try adjusting your search or filters.' : 'No projects available.'}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredProjects.map((p) => {
            const pct = p.totalTasks > 0 ? Math.round((p.completedTasks / p.totalTasks) * 100) : 0;
            return (
              <div
                key={p.id}
                className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="h-9 w-9 rounded-lg bg-[#EEF2F7] text-[#26344B] flex items-center justify-center shrink-0">
                        <Folder className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-semibold text-[#1E293B] truncate">{p.name}</h3>
                        <p className="text-xs text-slate-500 truncate">
                          {p.teamName} • Manager: {p.managerName}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-medium shrink-0 ${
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
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#26344B] dark:bg-blue-400 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5" />
                      Due: {p.dueDate || 'Not set'}
                    </span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openDetail(p)}
                        className="min-h-[44px] inline-flex items-center gap-1 font-medium text-[#26344B] hover:underline cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Details</span>
                      </button>
                      {canManage && (
                        <>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="min-h-[44px] font-medium text-[#1E293B] hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(p)}
                            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-red-600 hover:text-red-700 cursor-pointer"
                            aria-label={`Delete ${p.name}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </>
                      )}
                    </div>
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
            <label htmlFor="proj-name" className="block text-sm font-medium text-[#1E293B] mb-1">
              Project Name
            </label>
            <input
              id="proj-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="e.g. Client Onboarding"
            />
          </div>

          <div>
            <label htmlFor="proj-desc" className="block text-sm font-medium text-[#1E293B] mb-1">
              Description
            </label>
            <textarea
              id="proj-desc"
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="Brief project overview..."
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="proj-team" className="block text-sm font-medium text-[#1E293B] mb-1">
                Team
              </label>
              <select
                id="proj-team"
                value={form.teamId}
                onChange={(e) => setForm({ ...form, teamId: e.target.value })}
                className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
              >
                <option value="">Select team &amp; manager</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} (Manager: {t.managerName})
                  </option>
                ))}
              </select>
              <p className="text-[11px] text-[var(--ws-muted)] mt-1">
                {(() => {
                  const selectedTeam = teams.find((t) => String(t.id) === String(form.teamId));
                  if (selectedTeam) {
                    return `Assigned manager: ${selectedTeam.managerName}`;
                  }
                  return 'Need a different manager? Create a team for them on the Teams page first.';
                })()}
              </p>
            </div>

            <div>
              <label htmlFor="proj-status" className="block text-sm font-medium text-[#1E293B] mb-1">
                Status
              </label>
              <select
                id="proj-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
              >
                <option value="PLANNED">Planned</option>
                <option value="ACTIVE">Active</option>
                <option value="ON_HOLD">On Hold</option>
                <option value="COMPLETED">Completed</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="proj-due" className="block text-sm font-medium text-[#1E293B] mb-1">
              Due Date
            </label>
            <input
              id="proj-due"
              type="date"
              disabled={Boolean(editing && currentUser?.role !== 'ADMIN')}
              min={editing?.dueDate && editing.dueDate < getLocalTodayIso() ? undefined : getLocalTodayIso()}
              value={form.dueDate}
              onChange={(e) => setForm({ ...form, dueDate: e.target.value })}
              className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none disabled:bg-slate-50 disabled:text-slate-400"
            />
            {editing && currentUser?.role !== 'ADMIN' && (
              <p className="text-[11px] text-[var(--ws-muted)] mt-1">
                Only administrators can change a project&apos;s due date.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Project'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Project Detail Modal */}
      <Modal
        open={Boolean(detailProject)}
        title={detailProject?.name || 'Project Details'}
        onClose={() => setDetailProject(null)}
        maxWidth="max-w-2xl"
      >
        {detailProject && (
          <div className="space-y-5 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-slate-500">
                Team: <span className="font-medium text-[#1E293B]">{detailProject.teamName}</span> •
                Manager: <span className="font-medium text-[#1E293B]">{detailProject.managerName}</span>
              </p>
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-medium ${
                  STATUS_BADGES[detailProject.status] || STATUS_BADGES.ACTIVE
                }`}
              >
                {detailProject.status.replace('_', ' ')}
              </span>
            </div>

            {detailProject.description && (
              <p className="text-slate-600 leading-relaxed">{detailProject.description}</p>
            )}

            <div>
              <div className="flex justify-between text-xs text-slate-500 mb-1">
                <span>
                  Task Progress ({detailProject.completedTasks}/{detailProject.totalTasks})
                </span>
                <span>
                  {detailProject.totalTasks > 0
                    ? Math.round((detailProject.completedTasks / detailProject.totalTasks) * 100)
                    : 0}
                  %
                </span>
              </div>
              <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#26344B] dark:bg-blue-400"
                  style={{
                    width: `${
                      detailProject.totalTasks > 0
                        ? Math.round((detailProject.completedTasks / detailProject.totalTasks) * 100)
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>

            {detailLoading ? (
              <SkeletonRows rows={3} />
            ) : (
              <>
                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Team Members ({detailMembers.length})
                  </h4>
                  {detailMembers.length === 0 ? (
                    <p className="text-xs text-slate-500">No members listed for this team.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {detailMembers.map((m) => (
                        <span
                          key={m.id}
                          className="px-2.5 py-1 rounded-full text-xs font-medium bg-[#F8FAFC] border border-slate-200 text-[#1E293B]"
                        >
                          {m.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div>
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Project Tasks ({detailTasks.length})
                  </h4>
                  {detailTasks.length === 0 ? (
                    <p className="text-xs text-slate-500">
                      {currentUser?.role === 'EMPLOYEE'
                        ? 'No tasks assigned to you in this project.'
                        : 'No tasks created for this project yet.'}
                    </p>
                  ) : (
                    <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 max-h-60 overflow-y-auto">
                      {detailTasks.map((t) => (
                        <div key={t.id} className="p-3 flex items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="font-medium text-[#1E293B] truncate">{t.title}</p>
                            <p className="text-xs text-slate-500 truncate">
                              {t.assignedToName || 'Unassigned'} • Due {t.dueDate || 'Not set'}
                            </p>
                          </div>
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-[#EEF2F7] text-[#1E293B] shrink-0">
                            {t.status.replace('_', ' ')}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {(() => {
                  const todayStr = new Date().toISOString().slice(0, 10);
                  const completed = detailTasks.filter((t) => t.status === 'DONE').length;
                  const pending = detailTasks.filter((t) => t.status !== 'DONE').length;
                  const overdue = detailTasks.filter(
                    (t) => t.status !== 'DONE' && t.dueDate && t.dueDate < todayStr
                  ).length;
                  const story = [
                    `Project Story: ${detailProject.name}`,
                    `Team: ${detailProject.teamName} (Manager: ${detailProject.managerName})`,
                    `Status: ${detailProject.status.replace('_', ' ')}${
                      detailProject.dueDate ? ` | Due: ${detailProject.dueDate}` : ''
                    }`,
                    `Summary: ${completed} completed, ${pending} pending, ${overdue} overdue (${detailTasks.length} visible tasks).`,
                  ].join('\n');

                  return (
                    <div className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                          Project Story
                        </h4>
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await navigator.clipboard.writeText(story);
                              toast.success('Project story copied.');
                            } catch {
                              toast.error('Unable to copy project story.');
                            }
                          }}
                          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-[#1E293B] hover:bg-slate-50 cursor-pointer"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          <span>Copy</span>
                        </button>
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-xs text-slate-600 leading-relaxed">
                        {story}
                      </pre>
                    </div>
                  );
                })()}
              </>
            )}
          </div>
        )}
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title="Delete Project with Completed Tasks"
        onClose={() => {
          setDeleteTarget(null);
          setDeleteConfirmName('');
        }}
      >
        {deleteTarget && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (deleteConfirmName.trim() !== deleteTarget.name) return;
              executeDelete(deleteTarget.id);
            }}
            className="space-y-4"
          >
            <div className="rounded-lg border border-amber-200 bg-amber-50 dark:border-amber-800 dark:bg-amber-950/60 px-3.5 py-2.5 text-sm text-amber-800 dark:text-amber-200">
              Warning: <strong>{deleteTarget.name}</strong> has{' '}
              {deleteTarget.completedTasks} completed task
              {deleteTarget.completedTasks === 1 ? '' : 's'}. Deleting this project will
              permanently delete all tasks and their history will be lost.
            </div>
            <div>
              <label htmlFor="delete-project-confirm" className="block text-sm font-medium text-[#1E293B] mb-1">
                Type <span className="font-semibold">{deleteTarget.name}</span> to confirm
              </label>
              <input
                id="delete-project-confirm"
                type="text"
                value={deleteConfirmName}
                onChange={(e) => setDeleteConfirmName(e.target.value)}
                placeholder={deleteTarget.name}
                className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-red-500 focus:outline-none"
              />
            </div>
            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setDeleteTarget(null);
                  setDeleteConfirmName('');
                }}
                className="min-h-[44px] rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deletingProject || deleteConfirmName.trim() !== deleteTarget.name}
                className="min-h-[44px] rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white px-4 py-2 text-sm font-medium cursor-pointer"
              >
                {deletingProject ? 'Deleting...' : 'Delete Project'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
