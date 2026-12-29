import { useEffect, useState } from 'react';
import { Check, Inbox, X } from 'lucide-react';
import { joinRequestsApi } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { EmptyState } from '../../components/ui/StateBlocks';

const STATUS_BADGE = {
  PENDING: 'bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300',
  APPROVED: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300',
  REJECTED: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
};

function formatRole(role) {
  if (!role) return '';
  return role.charAt(0) + role.slice(1).toLowerCase();
}

export default function JoinRequestsSection({ onApproved }) {
  const toast = useToast();
  const [requests, setRequests] = useState([]);
  const [pendingCount, setPendingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  async function loadRequests() {
    try {
      const [list, countRes] = await Promise.all([
        joinRequestsApi.list(),
        joinRequestsApi.pendingCount(),
      ]);
      setRequests(list);
      setPendingCount(countRes?.count ?? 0);
    } catch (err) {
      toast.error(err.message || 'Failed to load account requests.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadRequests();
  }, []);

  async function handleApprove(req) {
    setBusyId(req.id);
    try {
      await joinRequestsApi.approve(req.id);
      toast.success(`Approved ${req.name} (${formatRole(req.requestedRole)}).`);
      await loadRequests();
      if (onApproved) await onApproved();
    } catch (err) {
      toast.error(err.message || 'Failed to approve request.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(req) {
    if (!window.confirm(`Reject account request from ${req.name} (${req.email})?`)) return;
    setBusyId(req.id);
    try {
      await joinRequestsApi.reject(req.id);
      toast.success(`Rejected request from ${req.name}.`);
      await loadRequests();
    } catch (err) {
      toast.error(err.message || 'Failed to reject request.');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-semibold text-[var(--ws-text)]">Requests</h2>
          <span
            aria-label={`${pendingCount} pending requests`}
            className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300"
          >
            {pendingCount} pending
          </span>
        </div>
      </div>

      {loading ? (
        <div className="bg-[var(--ws-surface)] rounded-xl border border-[var(--ws-border)] p-6 text-sm text-[var(--ws-muted)]">
          Loading requests...
        </div>
      ) : requests.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title="No account requests"
          description="New access requests submitted from the Create account page will appear here."
        />
      ) : (
        <div className="bg-[var(--ws-surface)] rounded-xl border border-[var(--ws-border)] divide-y divide-slate-100">
          {requests.map((req) => (
            <div
              key={req.id}
              className="p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-[var(--ws-text)] truncate">{req.name}</p>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-medium bg-[#EEF2F7] text-[#26344B] dark:bg-slate-800 dark:text-slate-200">
                    {formatRole(req.requestedRole)}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[11px] font-medium ${
                      STATUS_BADGE[req.status] || STATUS_BADGE.PENDING
                    }`}
                  >
                    {formatRole(req.status)}
                  </span>
                </div>
                <p className="text-xs text-[var(--ws-muted)] truncate">
                  {req.email}
                  {req.decidedByName ? ` • Decided by ${req.decidedByName}` : ''}
                </p>
              </div>

              {req.status === 'PENDING' && (
                <div className="flex items-center gap-2 shrink-0">
                  {req.requestedRole === 'EMPLOYEE' && (
                    <button
                      type="button"
                      disabled={busyId === req.id}
                      onClick={() => handleApprove(req)}
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg bg-[#26344B] hover:bg-[#1E293B] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] disabled:opacity-60 text-white px-3.5 py-2 text-xs font-medium cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Approve</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busyId === req.id}
                    onClick={() => handleReject(req)}
                    className="min-h-[44px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-60 text-slate-600 dark:text-slate-300 px-3.5 py-2 text-xs font-medium cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Reject</span>
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
