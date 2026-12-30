import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Plus,
  Calendar,
  MessageSquare,
  Loader2,
  AlertTriangle,
  GripVertical,
} from 'lucide-react';
import api from '../services/api';
import { getSocket } from '../services/socket';
import { useToast } from '../context/ToastContext';
import { Avatar } from '../components/Avatar';
import { TaskModal } from '../components/TaskModal';
import {
  PRIORITY_CONFIG,
  extractErrorMessage,
  formatShortDate,
  isOverdue,
} from '../utils/format';
import type { Project, Task, TaskStatus, User } from '../types';

const COLUMNS: Array<{ id: TaskStatus; title: string; dotColor: string; accent: string }> = [
  { id: 'todo', title: 'To Do', dotColor: 'bg-slate-400', accent: 'border-t-slate-400' },
  { id: 'in_progress', title: 'In Progress', dotColor: 'bg-indigo-500', accent: 'border-t-indigo-500' },
  { id: 'review', title: 'Review', dotColor: 'bg-amber-500', accent: 'border-t-amber-500' },
  { id: 'completed', title: 'Completed', dotColor: 'bg-emerald-500', accent: 'border-t-emerald-500' },
];

export const KanbanBoardPage: React.FC = () => {
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedProjectId = searchParams.get('project') || '';

  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<TaskStatus | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [defaultStatus, setDefaultStatus] = useState<TaskStatus>('todo');

  const fetchMeta = useCallback(async () => {
    try {
      const [pRes, uRes] = await Promise.all([api.get('/projects'), api.get('/users')]);
      const loadedProjects: Project[] = pRes.data.data.projects || [];
      setProjects(loadedProjects);
      setUsers(uRes.data.data.users || []);
      return loadedProjects;
    } catch {
      return [];
    }
  }, []);

  const fetchTasks = useCallback(async (projectId?: string) => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (projectId) params.project = projectId;
      const { data } = await api.get('/tasks', { params });
      setTasks(data.data.tasks || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load board tasks.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  useEffect(() => {
    fetchTasks(selectedProjectId || undefined);
  }, [selectedProjectId, fetchTasks]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    if (selectedProjectId) {
      socket.emit('join:project', selectedProjectId);
    }

    const onCreated = (task: Task) => {
      const taskProjId = typeof task.project === 'string' ? task.project : task.project?._id;
      if (selectedProjectId && taskProjId !== selectedProjectId) return;
      setTasks((prev) => (prev.some((t) => t._id === task._id) ? prev : [task, ...prev]));
    };

    const onUpdated = (task: Task) => {
      setTasks((prev) => prev.map((t) => (t._id === task._id ? task : t)));
    };

    const onMoved = (payload: { task: Task }) => {
      setTasks((prev) => prev.map((t) => (t._id === payload.task._id ? payload.task : t)));
    };

    const onDeleted = (payload: { taskId: string }) => {
      setTasks((prev) => prev.filter((t) => t._id !== payload.taskId));
    };

    socket.on('task:created', onCreated);
    socket.on('task:updated', onUpdated);
    socket.on('task:moved', onMoved);
    socket.on('task:deleted', onDeleted);

    return () => {
      if (selectedProjectId) {
        socket.emit('leave:project', selectedProjectId);
      }
      socket.off('task:created', onCreated);
      socket.off('task:updated', onUpdated);
      socket.off('task:moved', onMoved);
      socket.off('task:deleted', onDeleted);
    };
  }, [selectedProjectId]);

  const handleDrop = async (targetStatus: TaskStatus) => {
    setDragOverColumn(null);
    if (!draggedTaskId) return;

    const task = tasks.find((t) => t._id === draggedTaskId);
    setDraggedTaskId(null);
    if (!task || task.status === targetStatus) return;

    // Optimistic UI update
    const previousTasks = tasks;
    setTasks((prev) =>
      prev.map((t) => (t._id === task._id ? { ...t, status: targetStatus } : t))
    );

    try {
      const { data } = await api.patch(`/tasks/${task._id}/move`, {
        status: targetStatus,
        order: tasks.filter((t) => t.status === targetStatus).length,
      });
      setTasks((prev) => prev.map((t) => (t._id === task._id ? data.data.task : t)));
      showToast(`Moved to ${COLUMNS.find((c) => c.id === targetStatus)?.title}.`, 'success');
    } catch (err) {
      setTasks(previousTasks);
      showToast(extractErrorMessage(err, 'Failed to move task.'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Kanban Board</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Drag and drop cards across columns to update task status in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={selectedProjectId}
            onChange={(e) => {
              const val = e.target.value;
              if (val) setSearchParams({ project: val });
              else setSearchParams({});
            }}
            className="rounded-xl border bg-white dark:bg-slate-900 px-3.5 py-2 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
          >
            <option value="">All Projects</option>
            {projects.map((p) => (
              <option key={p._id} value={p._id}>
                {p.name} ({p.key})
              </option>
            ))}
          </select>

          <button
            onClick={() => {
              setSelectedTask(null);
              setDefaultStatus('todo');
              setModalOpen(true);
            }}
            disabled={projects.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium shadow-sm disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> Add Task
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {COLUMNS.map((col) => {
            const columnTasks = tasks.filter((t) => t.status === col.id);
            const isOver = dragOverColumn === col.id;

            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverColumn(col.id);
                }}
                onDragLeave={() => setDragOverColumn(null)}
                onDrop={() => handleDrop(col.id)}
                className={`rounded-2xl border border-t-4 ${col.accent} bg-slate-100/70 dark:bg-slate-900/60 p-3 min-h-[420px] flex flex-col transition-all ${
                  isOver
                    ? 'ring-2 ring-indigo-500/60 bg-indigo-500/5 dark:bg-indigo-500/10'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between px-1 mb-3">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${col.dotColor}`} />
                    <h2 className="text-sm font-semibold">{col.title}</h2>
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                      {columnTasks.length}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setSelectedTask(null);
                      setDefaultStatus(col.id);
                      setModalOpen(true);
                    }}
                    disabled={projects.length === 0}
                    className="p-1 rounded-lg text-slate-400 hover:text-indigo-500 hover:bg-white dark:hover:bg-slate-800 disabled:opacity-40"
                    title={`Add task to ${col.title}`}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2.5 flex-1">
                  {columnTasks.length === 0 ? (
                    <div className="h-24 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 flex items-center justify-center text-xs text-slate-400">
                      Drop tasks here
                    </div>
                  ) : (
                    columnTasks.map((task) => {
                      const prio = PRIORITY_CONFIG[task.priority];
                      const proj = typeof task.project === 'object' ? task.project : null;
                      const overdue = isOverdue(task.dueDate, task.status);

                      return (
                        <div
                          key={task._id}
                          draggable
                          onDragStart={() => setDraggedTaskId(task._id)}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverColumn(null);
                          }}
                          onClick={() => {
                            setSelectedTask(task);
                            setModalOpen(true);
                          }}
                          className={`group cursor-pointer rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5 shadow-sm hover:border-indigo-500/50 hover:shadow-md transition-all ${
                            draggedTaskId === task._id ? 'opacity-40 scale-95' : ''
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              {proj && (
                                <span
                                  className="text-[10px] font-bold px-1.5 py-0.5 rounded text-white"
                                  style={{ backgroundColor: proj.color || '#6366f1' }}
                                >
                                  {proj.key}
                                </span>
                              )}
                              <span
                                className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${prio.badgeClass}`}
                              >
                                {prio.label}
                              </span>
                            </div>
                            <GripVertical className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                          </div>

                          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug mb-1.5">
                            {task.title}
                          </h3>

                          {task.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mb-3">
                              {task.description}
                            </p>
                          )}

                          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
                            <div className="flex items-center gap-2.5 text-[11px]">
                              {task.dueDate && (
                                <span
                                  className={`inline-flex items-center gap-1 ${
                                    overdue
                                      ? 'text-rose-600 dark:text-rose-400 font-medium'
                                      : 'text-slate-500 dark:text-slate-400'
                                  }`}
                                >
                                  {overdue ? (
                                    <AlertTriangle className="w-3 h-3" />
                                  ) : (
                                    <Calendar className="w-3 h-3" />
                                  )}
                                  {formatShortDate(task.dueDate)}
                                </span>
                              )}
                              <span className="inline-flex items-center gap-1 text-slate-400">
                                <MessageSquare className="w-3 h-3" />
                                {task.commentCount || 0}
                              </span>
                            </div>

                            {task.assignee ? (
                              <Avatar
                                name={task.assignee.name}
                                color={task.assignee.avatarColor}
                                size="xs"
                              />
                            ) : (
                              <span className="text-[10px] text-slate-400">Unassigned</span>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TaskModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        task={selectedTask}
        projects={projects}
        users={users}
        defaultProjectId={selectedProjectId || projects[0]?._id}
        defaultStatus={defaultStatus}
        onSaved={() => fetchTasks(selectedProjectId || undefined)}
        onDeleted={() => fetchTasks(selectedProjectId || undefined)}
      />
    </div>
  );
};
