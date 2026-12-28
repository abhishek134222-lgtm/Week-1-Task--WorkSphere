import { useEffect, useMemo, useState } from 'react';
import { Eye, EyeOff, Folder, Plus, Search, Users, UsersRound, X } from 'lucide-react';
import { dashboardApi, usersApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import StatCard from '../../components/ui/StatCard';
import Modal from '../../components/ui/Modal';
import JoinRequestsSection from '../shared/JoinRequestsSection';
import {
  EmptyState,
  ErrorBanner,
  RefreshBar,
  SkeletonCards,
  SkeletonRows,
} from '../../components/ui/StateBlocks';

const EMPTY_FORM = {
  name: '',
  email: '',
  password: '',
  role: 'EMPLOYEE',
  active: true,
};

function formatRole(role) {
  if (!role) return '';
  return role.charAt(0) + role.slice(1).toLowerCase();
}

export default function AdminDashboard({ usersOnly = false }) {
  const { user: currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'ADMIN';
  const toast = useToast();
  const [summary, setSummary] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [showPassword, setShowPassword] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [showAdminPassword, setShowAdminPassword] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function loadData({ silent = false } = {}) {
    if (!silent) {
      setLoading(true);
    } else {
      setRefreshing(true);
    }
    setError('');
    try {
      const [summaryData, usersData] = await Promise.all([
        usersOnly ? Promise.resolve(null) : dashboardApi.summary(),
        usersApi.list(),
      ]);
      setSummary(summaryData);
      setUsers(usersData);
      setLastUpdated(new Date());
    } catch (err) {
      const msg = err.message || 'Failed to load dashboard data.';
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
  }, [usersOnly]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (q && !u.name.toLowerCase().includes(q) && !u.email.toLowerCase().includes(q)) {
        return false;
      }
      if (roleFilter !== 'ALL' && u.role !== roleFilter) return false;
      if (statusFilter === 'ACTIVE' && !u.active) return false;
      if (statusFilter === 'INACTIVE' && u.active) return false;
      return true;
    });
  }, [users, search, roleFilter, statusFilter]);

  const hasFilters = search.trim() !== '' || roleFilter !== 'ALL' || statusFilter !== 'ALL';

  function clearFilters() {
    setSearch('');
    setRoleFilter('ALL');
    setStatusFilter('ALL');
  }

  function openCreateModal() {
    setEditingUser(null);
    setForm(EMPTY_FORM);
    setShowPassword(false);
    setFormError('');
    setModalOpen(true);
  }

  function openEditModal(u) {
    setEditingUser(u);
    setForm({
      name: u.name,
      email: u.email,
      password: '',
      role: u.role,
      active: u.active,
    });
    setShowPassword(false);
    setFormError('');
    setModalOpen(true);
  }

  async function handleSave(e) {
    e.preventDefault();
    setFormError('');
    if (!form.name.trim() || !form.email.trim()) {
      setFormError('Name and email are required.');
      return;
    }
    if (!editingUser && form.password.length < 8) {
      setFormError('Password must be at least 8 characters.');
      return;
    }
    if (editingUser && form.password.trim() && form.password.trim().length < 8) {
      setFormError('Password must be at least 8 characters.');
      return;
    }

    setSaving(true);
    try {
      if (editingUser) {
        const payload = {
          name: form.name.trim(),
          email: form.email.trim(),
          role: form.role,
          active: form.active,
        };
        if (form.password.trim()) {
          payload.password = form.password.trim();
        }
        await usersApi.update(editingUser.id, payload);
        toast.success('User updated.');
      } else {
        await usersApi.create({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          active: form.active,
        });
        toast.success('User created.');
      }
      setModalOpen(false);
      await loadData({ silent: true });
    } catch (err) {
      setFormError(err.message || 'Failed to save user.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(u) {
    const actionLabel = u.active ? 'Deactivate' : 'Activate';
    if (u.active && !window.confirm(`Deactivate ${u.name}?`)) return;
    try {
      await usersApi.updateStatus(u.id, !u.active);
      toast.success(`User ${actionLabel.toLowerCase()}d.`);
      await loadData({ silent: true });
    } catch (err) {
      toast.error(err.message || 'Failed to update user status.');
    }
  }

  function openDeleteModal(u) {
    setDeleteTarget(u);
    setConfirmEmail('');
    setAdminPassword('');
    setShowAdminPassword(false);
    setDeleteError('');
  }

  async function handleDeleteUser(e) {
    e.preventDefault();
    if (!deleteTarget) return;
    setDeleteError('');
    if (confirmEmail.trim().toLowerCase() !== deleteTarget.email.toLowerCase()) {
      setDeleteError('Please type the user email exactly to confirm deletion.');
      return;
    }
    if (!adminPassword) {
      setDeleteError('Please enter your current password.');
      return;
    }

    setDeleting(true);
    try {
      await usersApi.remove(deleteTarget.id, adminPassword);
      toast.success(`Deleted ${deleteTarget.name}.`);
      setDeleteTarget(null);
      await loadData({ silent: true });
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete user.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        {!usersOnly ? (
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B] tracking-tight">
              Welcome, {currentUser?.name}
            </h1>
            <span className="inline-block mt-2 px-3 py-0.5 rounded-full text-xs font-medium bg-[#EBF0F7] text-[#334155]">
              Admin
            </span>
          </div>
        ) : (
          <div>
            <h1 className="text-2xl font-bold text-[#1E293B]">Users</h1>
            <p className="text-sm text-slate-500 mt-0.5">Manage workspace accounts and roles.</p>
          </div>
        )}
        <RefreshBar
          lastUpdated={lastUpdated}
          refreshing={refreshing}
          onRefresh={() => loadData({ silent: true })}
        />
      </div>

      {error && <ErrorBanner message={error} onRetry={() => loadData()} />}

      {!usersOnly &&
        (loading ? (
          <SkeletonCards count={3} />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
            <StatCard
              label="Users"
              value={summary?.totalUsers ?? users.length}
              icon={Users}
              tone="slate"
            />
            <StatCard
              label="Teams"
              value={summary?.totalTeams ?? 0}
              icon={UsersRound}
              tone="slate"
            />
            <StatCard
              label="Projects"
              value={summary?.totalProjects ?? 0}
              icon={Folder}
              tone="slate"
            />
          </div>
        ))}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[#1E293B]">Users</h2>
          <button
            type="button"
            onClick={openCreateModal}
            className="min-h-[44px] inline-flex items-center gap-2 rounded-lg bg-[#26344B] hover:bg-[#1E293B] text-white text-sm font-medium px-4 py-2.5 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add User</span>
          </button>
        </div>

        {/* Search & Filters */}
        <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              aria-label="Search users"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-[#F8FAFC] pl-9 pr-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
            />
          </div>

          {isAdmin && (
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B]"
            >
              <option value="ALL">All Roles</option>
              <option value="ADMIN">Admin</option>
              <option value="MANAGER">Manager</option>
              <option value="EMPLOYEE">Employee</option>
            </select>
          )}

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B]"
          >
            <option value="ALL">All Statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="INACTIVE">Inactive</option>
          </select>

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
        ) : filteredUsers.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No matching users"
            description="Try adjusting your search or filter criteria."
          />
        ) : (
          <>
            {/* Mobile card layout */}
            <div className="md:hidden space-y-3">
              {filteredUsers.map((u) => (
                <div
                  key={u.id}
                  className="bg-white rounded-xl border border-slate-200 p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#1E293B] truncate">{u.name}</p>
                      <p className="text-xs text-slate-500 truncate">{u.email}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium shrink-0 ${
                        u.active
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {u.active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs">
                    <span className="font-medium text-slate-500">{formatRole(u.role)}</span>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => openEditModal(u)}
                        className="min-h-[44px] px-2 font-medium text-[#1E293B] cursor-pointer"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleStatus(u)}
                        className="min-h-[44px] px-2 font-medium text-slate-500 cursor-pointer"
                      >
                        {u.active ? 'Deactivate' : 'Activate'}
                      </button>
                      {u.id !== currentUser?.id && (
                        <button
                          type="button"
                          onClick={() => openDeleteModal(u)}
                          className="min-h-[44px] px-2 font-medium text-red-600 cursor-pointer"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden md:block bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#F8FAFC] border-b border-slate-200 text-xs font-semibold text-slate-500">
                      <th className="py-3.5 px-5">Name</th>
                      <th className="py-3.5 px-5">Email</th>
                      <th className="py-3.5 px-5">Role</th>
                      <th className="py-3.5 px-5">Status</th>
                      <th className="py-3.5 px-5">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-4 px-5 font-medium text-[#1E293B] whitespace-nowrap">
                          {u.name}
                        </td>
                        <td className="py-4 px-5 text-slate-500 whitespace-nowrap">{u.email}</td>
                        <td className="py-4 px-5 text-[#1E293B] whitespace-nowrap">
                          {formatRole(u.role)}
                        </td>
                        <td className="py-4 px-5 whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${
                              u.active
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                u.active ? 'bg-emerald-600' : 'bg-slate-400'
                              }`}
                            />
                            {u.active ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className="py-4 px-5 whitespace-nowrap">
                          <div className="flex items-center gap-4">
                            {isAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => openEditModal(u)}
                                  className="text-sm font-medium text-[#1E293B] hover:text-[#26344B] hover:underline cursor-pointer"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleStatus(u)}
                                  className="text-xs font-medium text-slate-500 hover:text-[#1E293B] cursor-pointer"
                                >
                                  {u.active ? 'Deactivate' : 'Activate'}
                                </button>
                              </>
                            )}
                            {u.id !== currentUser?.id && (
                              <button
                                type="button"
                                onClick={() => openDeleteModal(u)}
                                className="text-xs font-medium text-red-600 hover:text-red-700 cursor-pointer"
                              >
                                Delete
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </section>

      <JoinRequestsSection onApproved={() => loadData({ silent: true })} />

      <Modal
        open={modalOpen}
        title={editingUser ? 'Edit User' : 'Add User'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="user-name" className="block text-sm font-medium text-[#1E293B] mb-1">
              Full Name
            </label>
            <input
              id="user-name"
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="e.g. Neha Kapoor"
            />
          </div>

          <div>
            <label htmlFor="user-email" className="block text-sm font-medium text-[#1E293B] mb-1">
              Email
            </label>
            <input
              id="user-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="neha.kapoor@worksphere.com"
            />
          </div>

          <div>
            <label htmlFor="user-password" className="block text-sm font-medium text-[#1E293B] mb-1">
              {editingUser ? 'New Password (optional)' : 'Password'}
            </label>
            <div className="relative">
              <input
                id="user-password"
                type={showPassword ? 'text' : 'password'}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="w-full min-h-[44px] rounded-lg border border-slate-200 pl-3 pr-11 py-2 text-sm focus:border-[#26344B] focus:outline-none"
                placeholder={editingUser ? 'Leave blank to keep current password' : 'Minimum 8 characters'}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="user-role" className="block text-sm font-medium text-[#1E293B] mb-1">
                Role
              </label>
              <select
                id="user-role"
                value={isAdmin ? form.role : 'EMPLOYEE'}
                disabled={!isAdmin}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none disabled:opacity-60"
              >
                {isAdmin && <option value="ADMIN">Admin</option>}
                {isAdmin && <option value="MANAGER">Manager</option>}
                <option value="EMPLOYEE">Employee</option>
              </select>
            </div>

            <div>
              <label htmlFor="user-status" className="block text-sm font-medium text-[#1E293B] mb-1">
                Status
              </label>
              <select
                id="user-status"
                value={form.active ? 'active' : 'inactive'}
                onChange={(e) => setForm({ ...form, active: e.target.value === 'active' })}
                className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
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
              {saving ? 'Saving...' : editingUser ? 'Save Changes' : 'Create User'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        title="Delete User"
        onClose={() => setDeleteTarget(null)}
      >
        {deleteTarget && (
          <form onSubmit={handleDeleteUser} className="space-y-4">
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 space-y-1">
              <p className="font-semibold">Recommendation: Deactivate instead of deleting</p>
              <p>
                Deactivating preserves audit history. Only delete accounts that have never managed
                a team or been assigned tasks.
              </p>
            </div>

            {deleteError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {deleteError}
              </div>
            )}

            <div>
              <label htmlFor="delete-confirm-email" className="block text-sm font-medium text-[#1E293B] mb-1">
                Type <span className="font-semibold">{deleteTarget.email}</span> to confirm
              </label>
              <input
                id="delete-confirm-email"
                type="email"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder={deleteTarget.email}
                className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="delete-admin-password" className="block text-sm font-medium text-[#1E293B] mb-1">
                Your Admin Password
              </label>
              <div className="relative">
                <input
                  id="delete-admin-password"
                  type={showAdminPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Enter your current password"
                  className="w-full min-h-[44px] rounded-lg border border-slate-200 pl-3 pr-11 py-2 text-sm focus:border-[#26344B] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminPassword((prev) => !prev)}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showAdminPassword ? 'Hide password' : 'Show password'}
                >
                  {showAdminPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="min-h-[44px] rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleting}
                className="min-h-[44px] rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete User'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
