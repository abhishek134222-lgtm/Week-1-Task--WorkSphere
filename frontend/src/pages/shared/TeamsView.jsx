import { useEffect, useState } from 'react';
import { Plus, UserPlus, UsersRound } from 'lucide-react';
import { teamsApi, usersApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import Modal from '../../components/ui/Modal';

export default function TeamsView() {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';
  const canManage = isAdmin || currentUser?.role === 'MANAGER';

  const [teams, setTeams] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);
  const [name, setName] = useState('');
  const [managerId, setManagerId] = useState('');
  const [memberIds, setMemberIds] = useState([]);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [teamsData, usersData] = await Promise.all([
        teamsApi.list(),
        canManage ? usersApi.assignees() : Promise.resolve([]),
      ]);
      setTeams(teamsData);
      setAssignees(usersData);
    } catch (err) {
      setError(err.message || 'Failed to load teams.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  const managers = assignees.filter((u) => u.role === 'MANAGER' || u.role === 'ADMIN');

  function openCreate() {
    setEditingTeam(null);
    setName('');
    setManagerId(managers[0]?.id ? String(managers[0].id) : '');
    setMemberIds([]);
    setFormError('');
    setModalOpen(true);
  }

  function openEdit(team) {
    setEditingTeam(team);
    setName(team.name);
    setManagerId(String(team.managerId));
    setMemberIds(team.members.map((m) => m.id));
    setFormError('');
    setModalOpen(true);
  }

  function toggleMember(id) {
    setMemberIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError('');
    if (!name.trim() || !managerId) {
      setFormError('Team name and manager are required.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        managerId: Number(managerId),
        memberIds,
      };
      if (editingTeam) {
        await teamsApi.update(editingTeam.id, payload);
      } else {
        await teamsApi.create(payload);
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to save team.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B]">Teams</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isAdmin ? 'Create teams, assign managers, and manage members.' : 'View your teams and members.'}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-[#26344B] hover:bg-[#1E293B] text-white text-sm font-medium px-4 py-2.5 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Create Team</span>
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
          Loading teams...
        </div>
      ) : teams.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-sm text-slate-400">
          No teams available.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {teams.map((team) => (
            <div
              key={team.id}
              className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-lg bg-[#EEF2F7] text-[#26344B] flex items-center justify-center">
                      <UsersRound className="h-4 w-4" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-[#1E293B]">{team.name}</h3>
                      <p className="text-xs text-slate-500">Manager: {team.managerName}</p>
                    </div>
                  </div>
                  {canManage && (
                    <button
                      type="button"
                      onClick={() => openEdit(team)}
                      className="inline-flex items-center gap-1 text-xs font-medium text-[#26344B] hover:underline cursor-pointer"
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      <span>Manage</span>
                    </button>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-100">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
                    Members ({team.memberCount})
                  </p>
                  {team.members.length === 0 ? (
                    <p className="text-xs text-slate-400">No members assigned yet.</p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {team.members.map((m) => (
                        <span
                          key={m.id}
                          className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-[#F8FAFC] border border-slate-200 text-[#1E293B]"
                        >
                          {m.name}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editingTeam ? 'Edit Team & Members' : 'Create Team'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#1E293B] mb-1">Team Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="e.g. Platform Engineering"
            />
          </div>

          {isAdmin && (
            <div>
              <label className="block text-sm font-medium text-[#1E293B] mb-1">Manager</label>
              <select
                value={managerId}
                onChange={(e) => setManagerId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
              >
                <option value="">Select manager</option>
                {managers.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#1E293B] mb-2">Team Members</label>
            <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
              {assignees.map((u) => (
                <label
                  key={u.id}
                  className="flex items-center justify-between px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer"
                >
                  <span>
                    {u.name}{' '}
                    <span className="text-xs text-slate-400">({u.role.toLowerCase()})</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={memberIds.includes(u.id)}
                    onChange={() => toggleMember(u.id)}
                    className="rounded border-slate-300 text-[#26344B]"
                  />
                </label>
              ))}
            </div>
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
              {saving ? 'Saving...' : editingTeam ? 'Save Team' : 'Create Team'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

