import React, { useEffect, useState, useCallback } from 'react';
import {
  Plus,
  Search,
  CheckSquare,
  Calendar,
  MessageSquare,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { EmptyState } from '../components/EmptyState';
import { TaskModal } from '../components/TaskModal';
import {
  PRIORITY_CONFIG,
  TASK_STATUS_CONFIG,
  extractErrorMessage,
  formatDate,
  isOverdue,
} from '../utils/format';
import type { Project, Task, TaskStatus, User } from '../types';

export const MyTasksPage: React.FC = () => {
  const { showToast } = useToast();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const debouncedSearch = useDebounce(search, 250);

  const fetchTasks = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = { mine: 'true', sort: 'dueDate' };
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;

      const { data } = await api.get('/tasks', { params });
      setTasks(data.data.tasks || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load your tasks.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, priorityFilter, showToast]);

  useEffect(() => {
    fetchTasks();
  }, [fetchTasks]);

  useEffect(() => {
    Promise.all([api.get('/projects'), api.get('/users')])
      .then(([p, u]) => {
        setProjects(p.data.data.projects || []);
        setUsers(u.data.data.users || []);
      })
      .catch(() => {});
  }, []);

  const handleQuickStatus = async (task: Task, newStatus: TaskStatus) => {
    try {
      await api.patch(`/tasks/${task._id}/move`, { status: newStatus });
      showToast(`Status updated to ${TASK_STATUS_CONFIG[newStatus].label}.`, 'success');
      fetchTasks();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to update status.'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">My Tasks</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Track everything assigned to you across all projects.
          </p>
        </div>
        <button
          onClick={() => {
            setSelectedTask(null);
            setModalOpen(true);
          }}
          disabled={projects.length === 0}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium shadow-sm disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> New Task
        </button>
      </div>

      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search your tasks..."
            className="w-full rounded-xl border bg-white dark:bg-slate-900 pl-10 pr-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm outline-none"
        >
          <option value="">All Statuses</option>
          <option value="todo">To Do</option>
          <option value="in_progress">In Progress</option>
          <option value="review">Review</option>
          <option value="completed">Completed</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-xl border bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm outline-none"
        >
          <option value="">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="urgent">Urgent</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={CheckSquare}
          title="No assigned tasks"
          description="Tasks assigned to you will show up here for quick tracking."
        />
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-card">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  <th className="py-3.5 px-5">Task</th>
                  <th className="py-3.5 px-4">Project</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Priority</th>
                  <th className="py-3.5 px-4">Due Date</th>
                  <th className="py-3.5 px-4 text-right">Comments</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {tasks.map((task) => {
                  const proj = typeof task.project === 'object' ? task.project : null;
                  const prio = PRIORITY_CONFIG[task.priority];
                  const overdue = isOverdue(task.dueDate, task.status);

                  return (
                    <tr
                      key={task._id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3.5 px-5">
                        <button
                          onClick={() => {
                            setSelectedTask(task);
                            setModalOpen(true);
                          }}
                          className="text-sm font-medium hover:text-indigo-600 dark:hover:text-indigo-400 text-left"
                        >
                          {task.title}
                        </button>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400">
                        {proj ? (
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: proj.color || '#6366f1' }}
                            />
                            {proj.name}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-3.5 px-4">
                        <select
                          value={task.status}
                          onChange={(e) => handleQuickStatus(task, e.target.value as TaskStatus)}
                          className="rounded-lg border bg-slate-50 dark:bg-slate-950 px-2.5 py-1 text-xs font-medium outline-none"
                        >
                          <option value="todo">To Do</option>
                          <option value="in_progress">In Progress</option>
                          <option value="review">Review</option>
                          <option value="completed">Completed</option>
                        </select>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${prio.badgeClass}`}>
                          {prio.label}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs">
                        <span
                          className={`inline-flex items-center gap-1 ${
                            overdue ? 'text-rose-600 dark:text-rose-400 font-medium' : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {overdue ? <AlertTriangle className="w-3.5 h-3.5" /> : <Calendar className="w-3.5 h-3.5" />}
                          {task.dueDate ? formatDate(task.dueDate) : '—'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <MessageSquare className="w-3.5 h-3.5" />
                          {task.commentCount || 0}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <TaskModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        task={selectedTask}
        projects={projects}
        users={users}
        onSaved={() => fetchTasks()}
        onDeleted={() => fetchTasks()}
      />
    </div>
  );
};
