import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, UserPlus, UsersRound, X } from 'lucide-react';
import { teamsApi, usersApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import Modal from '../../components/ui/Modal';
import {
  EmptyState,
  ErrorBanner,
  RefreshBar,
  SkeletonRows,
} from '../../components/ui/StateBlocks';

export default function TeamsView() {
  const { user: currentUser } = useAuth();
  const toast = useToast();
  const isAdmin = currentUser?.role === 'ADMIN';
  const canManage = isAdmin || currentUser?.role === 'MANAGER';

  const [teams, setTeams] = useState([]);
  const [assignees, setAssignees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [managerFilter, setManagerFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState(null);
  const [name, setName] = useState('');
  const [managerId, setManagerId] = useState('');
  const [memberIds, setMemberIds] = useState([]);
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
      const [teamsData, usersData] = await Promise.all([
        teamsApi.list(),
        canManage ? usersApi.assignees() : Promise.resolve([]),
      ]);
      setTeams(teamsData);
      setAssignees(usersData);
      setLastUpdated(new Date());
    } catch (err) {
      const msg = err.message || 'Failed to load teams.';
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

  const managers = useMemo(
    () => assignees.filter((u) => u.active && u.role === 'MANAGER'),
    [assignees]
  );

  const managerOptions = useMemo(() => {
    if (!editingTeam?.managerId) return managers;
    if (managers.some((m) => m.id === editingTeam.managerId)) return managers;
    const legacyManager = assignees.find((u) => u.id === editingTeam.managerId);
    return [
      legacyManager || {
        id: editingTeam.managerId,
        name: editingTeam.managerName,
        role: 'INVALID',
        active: false,
      },
      ...managers,
    ];
  }, [managers, assignees, editingTeam]);

  const memberOptions = useMemo(() => {
    const valid = assignees.filter((u) => u.active && u.role === 'EMPLOYEE');
    if (!editingTeam?.members?.length) return valid;
    const validIds = new Set(valid.map((u) => u.id));
    const legacyMembers = editingTeam.members.filter((m) => !validIds.has(m.id));
    return [...legacyMembers, ...valid];
  }, [assignees, editingTeam]);

  const teamManagerOptions = useMemo(() => {
    const map = new Map();
    for (const t of teams) {
      if (t.managerId && !map.has(String(t.managerId))) {
        map.set(String(t.managerId), t.managerName);
      }
    }
    return Array.from(map.entries());
  }, [teams]);

  const filteredTeams = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teams.filter((team) => {
      if (
        q &&
        !team.name.toLowerCase().includes(q) &&
        !(team.managerName || '').toLowerCase().includes(q) &&
        !(team.members || []).some((m) => m.name.toLowerCase().includes(q))
      ) {
        return false;
      }
      if (managerFilter !== 'ALL' && String(team.managerId) !== managerFilter) {
        return false;
      }
      return true;
    });
  }, [teams, search, managerFilter]);

  const hasFilters = search.trim() !== '' || managerFilter !== 'ALL';

  function openCreate() {
    setEditingTeam(null);
    setName('');
    setManagerId(isAdmin ? (managers[0]?.id ? String(managers[0].id) : '') : String(currentUser?.id || ''));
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
        toast.success('Team updated.');
      } else {
        await teamsApi.create(payload);
        toast.success('Team created.');
      }
      setModalOpen(false);
      await loadData({ silent: true });
    } catch (err) {
      setFormError(err.message || 'Failed to save team.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#1E293B]">Teams</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            {isAdmin ? 'Create teams, assign managers, and manage members.' : 'View your teams and members.'}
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
              <span>Create Team</span>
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
            aria-label="Search teams"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search teams, managers, or members..."
            className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-[#F8FAFC] pl-9 pr-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
          />
        </div>

        {teamManagerOptions.length > 1 && (
          <select
            aria-label="Filter by manager"
            value={managerFilter}
            onChange={(e) => setManagerFilter(e.target.value)}
            className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B]"
          >
            <option value="ALL">All Managers</option>
            {teamManagerOptions.map(([id, mName]) => (
              <option key={id} value={id}>
                {mName}
              </option>
            ))}
          </select>
        )}

        {hasFilters && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setManagerFilter('ALL');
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
      ) : filteredTeams.length === 0 ? (
        <EmptyState
          icon={UsersRound}
          title="No teams found"
          description={hasFilters ? 'Try adjusting your search or filter.' : 'No teams available yet.'}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredTeams.map((team) => (
            <div
              key={team.id}
              className="bg-white rounded-xl border border-slate-200 shadow-xs p-5 flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3">
                    <div className="h-9 w-9 rounded-lg bg-[#EEF2F7] text-[#26344B] flex items-center justify-center shrink-0">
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
                      className="min-h-[44px] inline-flex items-center gap-1 text-xs font-medium text-[#26344B] hover:underline px-2 cursor-pointer"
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
            <label htmlFor="team-name" className="block text-sm font-medium text-[#1E293B] mb-1">
              Team Name
            </label>
            <input
              id="team-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="e.g. Platform Engineering"
            />
          </div>

          {isAdmin && (
            <div>
              <label htmlFor="team-manager" className="block text-sm font-medium text-[#1E293B] mb-1">
                Manager
              </label>
              <select
                id="team-manager"
                value={managerId}
                onChange={(e) => setManagerId(e.target.value)}
                className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
              >
                <option value="">Select manager</option>
                {managerOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.role}
                    {!m.active || m.role !== 'MANAGER' ? ' — invalid, replace' : ''})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-[#1E293B] mb-2">Team Members</label>
            <div className="max-h-44 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
              {memberOptions.map((u) => {
                const isLegacyInvalid = !u.active || u.role !== 'EMPLOYEE';
                return (
                  <label
                    key={u.id}
                    className="min-h-[44px] flex items-center justify-between px-3 py-2 text-sm hover:bg-slate-50 cursor-pointer"
                  >
                    <span>
                      {u.name}{' '}
                      <span className="text-xs text-slate-400">
                        ({u.role.toLowerCase()}
                        {isLegacyInvalid ? ' — invalid, uncheck to remove' : ''})
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={memberIds.includes(u.id)}
                      onChange={() => toggleMember(u.id)}
                      className="h-4 w-4 rounded border-slate-300 text-[#26344B]"
                    />
                  </label>
                );
              })}
            </div>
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
              {saving ? 'Saving...' : editingTeam ? 'Save Team' : 'Create Team'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
