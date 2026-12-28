import { useMemo, useState } from 'react';
import { AlertCircle, Calendar, CheckCircle2, Search, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { isTaskOverdue } from './DashboardInsights';

const COLUMNS = [
  {
    key: 'TODO',
    label: 'To Do',
    dotClass: 'bg-slate-500',
    containerClass: 'bg-[#F8FAFC] border-slate-200 dark:bg-slate-900/60 dark:border-slate-800',
    badgeClass: 'bg-slate-200/70 text-slate-700 dark:bg-slate-700/80 dark:text-slate-200',
  },
  {
    key: 'IN_PROGRESS',
    label: 'In Progress',
    dotClass: 'bg-blue-600',
    containerClass: 'bg-[#F4F7FB] border-blue-100 dark:bg-slate-900/60 dark:border-slate-800',
    badgeClass: 'bg-blue-100/80 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300',
  },
  {
    key: 'DONE',
    label: 'Done',
    dotClass: 'bg-emerald-600',
    containerClass: 'bg-[#F3FAF6] border-emerald-100 dark:bg-slate-900/60 dark:border-slate-800',
    badgeClass: 'bg-emerald-100/80 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300',
  },
];

const PRIORITY_RANK = { HIGH: 0, MEDIUM: 1, LOW: 2 };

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
  showAssigneeFilter = false,
}) {
  const { user: currentUser } = useAuth();
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [projectFilter, setProjectFilter] = useState('ALL');
  const [assigneeFilter, setAssigneeFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('dueDate');

  const projectOptions = useMemo(() => {
    const map = new Map();
    for (const t of tasks) {
      if (t.projectId && !map.has(String(t.projectId))) {
        map.set(String(t.projectId), t.projectName);
      }
    }
    return Array.from(map.entries());
  }, [tasks]);

  const assigneeOptions = useMemo(() => {
    const map = new Map();
    for (const t of tasks) {
      if (t.assignedToId && !map.has(String(t.assignedToId))) {
        map.set(String(t.assignedToId), t.assignedToName);
      }
    }
    return Array.from(map.entries());
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (q && !t.title.toLowerCase().includes(q) && !(t.projectName || '').toLowerCase().includes(q)) {
          return false;
        }
        if (priorityFilter !== 'ALL' && t.priority !== priorityFilter) return false;
        if (projectFilter !== 'ALL' && String(t.projectId) !== projectFilter) return false;
        if (assigneeFilter === 'UNASSIGNED' && t.assignedToId) return false;
        if (assigneeFilter !== 'ALL' && assigneeFilter !== 'UNASSIGNED' && String(t.assignedToId) !== assigneeFilter) {
          return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'priority') {
          return (PRIORITY_RANK[a.priority] ?? 9) - (PRIORITY_RANK[b.priority] ?? 9);
        }
        if (sortBy === 'title') {
          return a.title.localeCompare(b.title);
        }
        if (!a.dueDate && !b.dueDate) return 0;
        if (!a.dueDate) return 1;
        if (!b.dueDate) return -1;
        return a.dueDate.localeCompare(b.dueDate);
      });
  }, [tasks, search, priorityFilter, projectFilter, assigneeFilter, sortBy]);

  const hasFilters =
    search.trim() !== '' ||
    priorityFilter !== 'ALL' ||
    projectFilter !== 'ALL' ||
    assigneeFilter !== 'ALL' ||
    sortBy !== 'dueDate';

  function clearFilters() {
    setSearch('');
    setPriorityFilter('ALL');
    setProjectFilter('ALL');
    setAssigneeFilter('ALL');
    setSortBy('dueDate');
  }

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
    <div className="space-y-4">
      {/* Kanban Search, Filter & Sort Toolbar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[180px]">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            aria-label="Search tasks"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search tasks..."
            className="w-full min-h-[44px] rounded-lg border border-slate-200 bg-[#F8FAFC] pl-9 pr-3 py-2 text-sm focus:border-[#26344B] focus:outline-none"
          />
        </div>

        <select
          aria-label="Filter by priority"
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B]"
        >
          <option value="ALL">All Priorities</option>
          <option value="HIGH">High</option>
          <option value="MEDIUM">Medium</option>
          <option value="LOW">Low</option>
        </select>

        {projectOptions.length > 1 && (
          <select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B]"
          >
            <option value="ALL">All Projects</option>
            {projectOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}

        {showAssigneeFilter && (
          <select
            aria-label="Filter by assignee"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B]"
          >
            <option value="ALL">All Assignees</option>
            <option value="UNASSIGNED">Unassigned</option>
            {assigneeOptions.map(([id, name]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        )}

        <select
          aria-label="Sort tasks"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#1E293B]"
        >
          <option value="dueDate">Sort: Due Date</option>
          <option value="priority">Sort: Priority</option>
          <option value="title">Sort: Title</option>
        </select>

        {hasFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="min-h-[44px] inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>Clear all</span>
          </button>
        )}
      </div>

      <div className="flex gap-5 overflow-x-auto pb-2">
        {COLUMNS.map((col) => {
          const colTasks = filteredTasks.filter((t) => t.status === col.key);
          const totalColCount = tasks.filter((t) => t.status === col.key).length;
          return (
            <div
              key={col.key}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => handleDrop(e, col.key)}
              className={`flex-1 min-w-[260px] rounded-xl border p-4 flex flex-col gap-3 ${col.containerClass}`}
            >
              <div className="flex items-center justify-between px-1 pb-1">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${col.dotClass}`} />
                  <h4 className="text-sm font-semibold text-[#1E293B]">{col.label}</h4>
                </div>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full ${col.badgeClass}`}
                >
                  {colTasks.length !== totalColCount
                    ? `${colTasks.length}/${totalColCount}`
                    : colTasks.length}
                </span>
              </div>

              {colTasks.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 dark:border-slate-700 bg-white/60 dark:bg-slate-900/40 py-8 px-4 text-center text-xs text-slate-400">
                  No tasks in {col.label}
                </div>
              ) : (
                colTasks.map((task) => {
                  const isAssignee = canUserMoveTask(task);
                  const overdue = isTaskOverdue(task);
                  return (
                    <div
                      key={task.id}
                      draggable={isAssignee}
                      onDragStart={(e) => handleDragStart(e, task)}
                      onClick={() => onSelectTask && onSelectTask(task)}
                      className={`bg-[var(--ws-surface)] rounded-lg border p-4 shadow-2xs hover:border-slate-300 dark:hover:border-slate-600 transition-[transform,box-shadow,border-color] duration-200 hover:-translate-y-0.5 hover:shadow-sm cursor-pointer ${
                        overdue
                          ? 'border-red-300 dark:border-red-700/80 ring-1 ring-red-100 dark:ring-red-900/40'
                          : 'border-slate-200/90 dark:border-[var(--ws-border)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1">
                        <h5 className="text-sm font-semibold text-[var(--ws-text)] leading-snug">
                          {task.title}
                        </h5>
                        {overdue && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 dark:bg-red-950/70 dark:text-red-300 shrink-0">
                            <AlertCircle className="h-3 w-3" />
                            Overdue
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--ws-muted)] mb-3">{task.projectName}</p>

                      <div className="flex items-center justify-between gap-2 text-xs text-[var(--ws-muted)] pt-1">
                        <span className="truncate">{task.assignedToName || 'Unassigned'}</span>
                        {task.status === 'DONE' ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300 font-medium shrink-0">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Completed {formatShortDate(task.completedAt || task.dueDate)}
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1 shrink-0 ${
                              overdue ? 'text-red-600 dark:text-red-400 font-medium' : 'text-[var(--ws-muted)]'
                            }`}
                          >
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
                              className="min-h-[44px] sm:min-h-[34px] text-xs rounded-md border border-slate-200 bg-[#F8FAFC] px-2.5 py-1 text-[#1E293B] focus:outline-none focus:border-[#26344B] disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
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
    </div>
  );
}
