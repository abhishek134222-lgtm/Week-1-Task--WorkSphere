import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';

export default function ProfileView() {
  const { user, updateProfile, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage('');
    setError('');
    if (!name.trim()) {
      setError('Name is required.');
      return;
    }
    if (newPassword) {
      if (!currentPassword) {
        setError('Current password is required to change your password.');
        return;
      }
      if (newPassword.length < 8) {
        setError('New password must be at least 8 characters.');
        return;
      }
    }

    const passwordChanged = Boolean(newPassword.trim());
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        currentPassword: passwordChanged ? currentPassword : null,
        newPassword: newPassword.trim() || null,
      });
      setCurrentPassword('');
      setNewPassword('');
      if (passwordChanged) {
        logout();
        navigate('/login', {
          replace: true,
          state: { message: 'Password updated. Please sign in again.' },
        });
        return;
      }
      toast.success('Profile updated.');
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(err.message || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#1E293B]">Profile</h1>
        <p className="text-sm text-slate-500 mt-0.5">Manage your personal workspace details.</p>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-xs p-6">
        {message && (
          <div className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {message}
          </div>
        )}
        {error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="profile-name" className="block text-sm font-medium text-[#1E293B] mb-1">
              Full Name
            </label>
            <input
              id="profile-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-[44px] rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="profile-email" className="block text-sm font-medium text-[#1E293B] mb-1">
              Email
            </label>
            <input
              id="profile-email"
              type="email"
              value={user?.email || ''}
              disabled
              className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
            />
          </div>

          <div>
            <label htmlFor="profile-role" className="block text-sm font-medium text-[#1E293B] mb-1">
              Role
            </label>
            <input
              id="profile-role"
              type="text"
              value={user?.role || ''}
              disabled
              className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-500"
            />
          </div>

          <div>
            <label htmlFor="profile-current-password" className="block text-sm font-medium text-[#1E293B] mb-1">
              Current Password {newPassword ? '(required)' : '(required to change password)'}
            </label>
            <div className="relative">
              <input
                id="profile-current-password"
                type={showCurrent ? 'text' : 'password'}
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                placeholder="Enter current password"
                className="w-full min-h-[44px] rounded-lg border border-slate-200 pl-3 pr-11 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowCurrent((prev) => !prev)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="profile-new-password" className="block text-sm font-medium text-[#1E293B] mb-1">
              New Password (optional)
            </label>
            <div className="relative">
              <input
                id="profile-new-password"
                type={showNew ? 'text' : 'password'}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimum 8 characters (leave blank to keep current)"
                className="w-full min-h-[44px] rounded-lg border border-slate-200 pl-3 pr-11 py-2 text-sm focus:border-[#26344B] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowNew((prev) => !prev)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center absolute right-0 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label={showNew ? 'Hide new password' : 'Show new password'}
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="pt-2">
            <button
              type="submit"
              disabled={saving}
              className="min-h-[44px] rounded-lg bg-[#26344B] hover:bg-[#1E293B] disabled:opacity-60 px-5 py-2.5 text-sm font-medium text-white cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
