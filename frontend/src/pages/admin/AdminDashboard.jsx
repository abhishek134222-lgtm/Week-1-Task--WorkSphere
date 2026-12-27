import { useEffect, useState } from 'react';
import { Folder, Plus, Users, UsersRound } from 'lucide-react';
import { dashboardApi, usersApi } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import StatCard from '../../components/ui/StatCard';
import Modal from '../../components/ui/Modal';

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
  const [summary, setSummary] = useState(null);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [confirmEmail, setConfirmEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deleting, setDeleting] = useState(false);

  async function loadData() {
    setLoading(true);
    setError('');
    try {
      const [summaryData, usersData] = await Promise.all([
        usersOnly ? Promise.resolve(null) : dashboardApi.summary(),
        usersApi.list(),
      ]);
      setSummary(summaryData);
      setUsers(usersData);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [usersOnly]);

  function openCreateModal() {
    setEditingUser(null);
    setForm(EMPTY_FORM);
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
      } else {
        await usersApi.create({
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          active: form.active,
        });
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      setFormError(err.message || 'Failed to save user.');
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleStatus(u) {
    try {
      await usersApi.updateStatus(u.id, !u.active);
      await loadData();
    } catch (err) {
      setError(err.message || 'Failed to update user status.');
    }
  }

  function openDeleteModal(u) {
    setDeleteTarget(u);
    setConfirmEmail('');
    setAdminPassword('');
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
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setDeleteError(err.message || 'Failed to delete user.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-7">
      {!usersOnly && (
        <div>
          <h1 className="text-3xl font-bold text-[#1E293B] tracking-tight">
            Welcome, {currentUser?.name}
          </h1>
          <span className="inline-block mt-2 px-3 py-0.5 rounded-full text-xs font-medium bg-[#EBF0F7] text-[#334155]">
            Admin
          </span>
        </div>
      )}

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {!usersOnly && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
          <StatCard
            label="Users"
            value={loading ? '—' : summary?.totalUsers ?? users.length}
            icon={Users}
            tone="slate"
          />
          <StatCard
            label="Teams"
            value={loading ? '—' : summary?.totalTeams ?? 0}
            icon={UsersRound}
            tone="slate"
          />
          <StatCard
            label="Projects"
            value={loading ? '—' : summary?.totalProjects ?? 0}
            icon={Folder}
            tone="slate"
          />
        </div>
      )}

      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-[#1E293B]">Users</h2>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-lg bg-[#26344B] hover:bg-[#1E293B] text-white text-sm font-medium px-4 py-2.5 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Add User</span>
          </button>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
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
                {loading ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      Loading users...
                    </td>
                  </tr>
                ) : users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-400">
                      No users found.
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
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
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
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
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>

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
            <label className="block text-sm font-medium text-[#1E293B] mb-1">Full Name</label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="e.g. Neha Kapoor"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B] mb-1">Email</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder="neha.kapoor@worksphere.com"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-[#1E293B] mb-1">
              {editingUser ? 'New Password (optional)' : 'Password'}
            </label>
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              placeholder={editingUser ? 'Leave blank to keep current password' : 'Minimum 8 characters'}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-[#1E293B] mb-1">Role</label>
              <select
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
              >
                <option value="ADMIN">Admin</option>
                <option value="MANAGER">Manager</option>
                <option value="EMPLOYEE">Employee</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B] mb-1">Status</label>
              <select
                value={form.active ? 'active' : 'inactive'}
                onChange={(e) => setForm({ ...form, active: e.target.value === 'active' })}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm bg-white focus:border-[#26344B] focus:outline-none"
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
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#26344B] hover:bg-[#1E293B] disabled:opacity-60 px-4 py-2 text-sm font-medium text-white cursor-pointer"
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
              <label className="block text-sm font-medium text-[#1E293B] mb-1">
                Type <span className="font-semibold">{deleteTarget.email}</span> to confirm
              </label>
              <input
                type="email"
                value={confirmEmail}
                onChange={(e) => setConfirmEmail(e.target.value)}
                placeholder={deleteTarget.email}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-[#1E293B] mb-1">
                Your Admin Password
              </label>
              <input
                type="password"
                autoComplete="current-password"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                placeholder="Enter your current password"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={deleting}
                className="rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-60 px-4 py-2 text-sm font-medium text-white cursor-pointer"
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

