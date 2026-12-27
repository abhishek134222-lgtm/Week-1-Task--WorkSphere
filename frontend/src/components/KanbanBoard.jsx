import { Calendar, CheckCircle2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const COLUMNS = [
  {
    key: 'TODO',
    label: 'To Do',
    dotClass: 'bg-slate-500',
    containerClass: 'bg-[#F8FAFC] border-slate-200',
    badgeClass: 'bg-slate-200/70 text-slate-700',
  },
  {
    key: 'IN_PROGRESS',
    label: 'In Progress',
    dotClass: 'bg-blue-600',
    containerClass: 'bg-[#F4F7FB] border-blue-100',
    badgeClass: 'bg-blue-100/80 text-blue-700',
  },
  {
    key: 'DONE',
    label: 'Done',
    dotClass: 'bg-emerald-600',
    containerClass: 'bg-[#F3FAF6] border-emerald-100',
    badgeClass: 'bg-emerald-100/80 text-emerald-700',
  },
];

function formatShortDate(dateStr) {
  if (!dateStr) return 'No date';
  const date = new Date(`${dateStr}T00:00:00`);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export default function KanbanBoard({
  tasks,
  onStatusChange,
  onSelectTask,
  canChangeStatus = true,
}) {
  const { user: currentUser } = useAuth();

  function canUserMoveTask(task) {
    return Boolean(canChangeStatus && task.assignedToId && currentUser?.id === task.assignedToId);
  }

  function handleDragStart(e, task) {
    if (!canUserMoveTask(task)) return;
    e.dataTransfer.setData('text/plain', String(task.id));
  }

  function handleDrop(e, targetStatus) {
    e.preventDefault();
    if (!canChangeStatus) return;
    const taskId = Number(e.dataTransfer.getData('text/plain'));
    if (!taskId) return;
    const task = tasks.find((t) => t.id === taskId);
    if (task && canUserMoveTask(task) && task.status !== targetStatus) {
      onStatusChange(taskId, targetStatus);
    }
  }

  return (
    <div className="flex gap-5 overflow-x-auto pb-2">
      {COLUMNS.map((col) => {
        const colTasks = tasks.filter((t) => t.status === col.key);
        return (
          <div
            key={col.key}
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => handleDrop(e, col.key)}
            className={`flex-1 min-w-[280px] rounded-xl border p-4 flex flex-col gap-3 ${col.containerClass}`}
          >
            <div className="flex items-center justify-between px-1 pb-1">
              <div className="flex items-center gap-2">
                <span className={`h-2 w-2 rounded-full ${col.dotClass}`} />
                <h4 className="text-sm font-semibold text-[#1E293B]">{col.label}</h4>
              </div>
              <span
                className={`text-xs font-semibold px-2 py-0.5 rounded-full ${col.badgeClass}`}
              >
                {colTasks.length}
              </span>
            </div>

            {colTasks.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-200 bg-white/60 py-8 px-4 text-center text-xs text-slate-400">
                No tasks in {col.label}
              </div>
            ) : (
              colTasks.map((task) => {
                const isAssignee = canUserMoveTask(task);
                return (
                <div
                  key={task.id}
                  draggable={isAssignee}
                  onDragStart={(e) => handleDragStart(e, task)}
                  onClick={() => onSelectTask && onSelectTask(task)}
                  className="bg-white rounded-lg border border-slate-200/90 p-4 shadow-2xs hover:border-slate-300 transition-colors cursor-pointer"
                >
                  <div className="flex items-start justify-between gap-2 mb-1">
                    <h5 className="text-sm font-semibold text-[#1E293B] leading-snug">
                      {task.title}
                    </h5>
                  </div>
                  <p className="text-xs text-slate-500 mb-3">{task.projectName}</p>

                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 pt-1">
                    <span className="truncate">{task.assignedToName || 'Unassigned'}</span>
                    {task.status === 'DONE' ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium shrink-0">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Completed {formatShortDate(task.completedAt || task.dueDate)}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-500 shrink-0">
                        <Calendar className="h-3.5 w-3.5" />
                        Due {formatShortDate(task.dueDate)}
                      </span>
                    )}
                  </div>

                  {canChangeStatus && (
                    <div
                      className="mt-3 pt-2.5 border-t border-slate-100 space-y-1.5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wide">
                          {task.priority}
                        </span>
                        <select
                          aria-label={`Change status for ${task.title}`}
                          value={task.status}
                          disabled={!isAssignee}
                          title={
                            isAssignee
                              ? 'Update task status'
                              : task.assignedToId
                                ? 'Only the assigned user can change status'
                                : 'Unassigned tasks cannot change status'
                          }
                          onChange={(e) => onStatusChange(task.id, e.target.value)}
                          className="text-xs rounded-md border border-slate-200 bg-[#F8FAFC] px-2 py-1 text-[#1E293B] focus:outline-none focus:border-[#26344B] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                        >
                          <option value="TODO">To Do</option>
                          <option value="IN_PROGRESS">In Progress</option>
                          <option value="DONE">Done</option>
                        </select>
                      </div>
                      {!isAssignee && (
                        <p className="text-[11px] text-slate-400">
                          {task.assignedToId
                            ? `Only ${task.assignedToName} can change status.`
                            : 'Assign this task to change its status.'}
                        </p>
                      )}
                    </div>
                  )}
                </div>
                );
              })
            )}
          </div>
        );
      })}
    </div>
  );
}

