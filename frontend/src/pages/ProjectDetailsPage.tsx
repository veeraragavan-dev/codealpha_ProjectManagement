import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Plus,
  Columns3,
  Calendar,
  Users,
  Activity as ActivityIcon,
  Loader2,
  Pencil,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import api from '../services/api';
import { getSocket } from '../services/socket';
import { useToast } from '../context/ToastContext';
import { Avatar } from '../components/Avatar';
import { ProjectModal } from '../components/ProjectModal';
import { TaskModal } from '../components/TaskModal';
import {
  PRIORITY_CONFIG,
  PROJECT_STATUS_CONFIG,
  TASK_STATUS_CONFIG,
  extractErrorMessage,
  formatDate,
  formatRelativeTime,
} from '../utils/format';
import type { Activity, Project, Task, User } from '../types';

export const ProjectDetailsPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { showToast } = useToast();

  const [project, setProject] = useState<Project | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);

  const [editProjectOpen, setEditProjectOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [selectedNewMember, setSelectedNewMember] = useState('');

  const fetchDetails = useCallback(async () => {
    if (!id) return;
    try {
      const [projRes, usersRes] = await Promise.all([
        api.get(`/projects/${id}`),
        api.get('/users'),
      ]);
      setProject(projRes.data.data.project);
      setTasks(projRes.data.data.tasks || []);
      setActivities(projRes.data.data.activities || []);
      setUsers(usersRes.data.data.users || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not load project details.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [id, showToast]);

  useEffect(() => {
    fetchDetails();
  }, [fetchDetails]);

  useEffect(() => {
    if (!id) return;
    const socket = getSocket();
    if (!socket) return;

    socket.emit('join:project', id);
    const refresh = () => fetchDetails();
    socket.on('task:created', refresh);
    socket.on('task:updated', refresh);
    socket.on('task:moved', refresh);
    socket.on('task:deleted', refresh);
    socket.on('project:updated', refresh);

    return () => {
      socket.emit('leave:project', id);
      socket.off('task:created', refresh);
      socket.off('task:updated', refresh);
      socket.off('task:moved', refresh);
      socket.off('task:deleted', refresh);
      socket.off('project:updated', refresh);
    };
  }, [id, fetchDetails]);

  const handleDeleteProject = async () => {
    if (!project) return;
    if (!window.confirm(`Delete "${project.name}" and all its tasks?`)) return;
    try {
      await api.delete(`/projects/${project._id}`);
      showToast('Project deleted.', 'success');
      navigate('/projects');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to delete project.'), 'error');
    }
  };

  const handleAddMember = async () => {
    if (!project || !selectedNewMember) return;
    try {
      await api.post(`/projects/${project._id}/members`, {
        userId: selectedNewMember,
        role: 'member',
      });
      setSelectedNewMember('');
      showToast('Team member added.', 'success');
      fetchDetails();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to add member.'), 'error');
    }
  };

  const handleRemoveMember = async (memberId: string) => {
    if (!project) return;
    try {
      await api.delete(`/projects/${project._id}/members/${memberId}`);
      showToast('Member removed.', 'info');
      fetchDetails();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not remove member.'), 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-20">
        <p className="text-sm text-slate-500">Project not found or you do not have access.</p>
        <Link to="/projects" className="text-sm font-medium text-indigo-500 hover:underline mt-3 inline-block">
          Back to Projects
        </Link>
      </div>
    );
  }

  const stats = project.taskStats || { total: 0, completed: 0, in_progress: 0, review: 0, todo: 0, progress: 0, overdue: 0 };
  const statusCfg = PROJECT_STATUS_CONFIG[project.status];
  const prioCfg = PRIORITY_CONFIG[project.priority];
  const memberIds = new Set(project.members.map((m) => m.user._id));
  const availableUsers = users.filter((u) => !memberIds.has(u._id));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
        <div className="space-y-2">
          <Link
            to="/projects"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-indigo-500"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Projects
          </Link>
          <div className="flex items-center gap-3">
            <div
              className="w-11 h-11 rounded-2xl flex items-center justify-center text-white text-sm font-bold shrink-0"
              style={{ backgroundColor: project.color || '#6366f1' }}
            >
              {project.key}
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{project.name}</h1>
              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${statusCfg.badgeClass}`}>
                  {statusCfg.label}
                </span>
                <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${prioCfg.badgeClass}`}>
                  {prioCfg.label}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                  <Calendar className="w-3.5 h-3.5" />
                  Due {project.deadline ? formatDate(project.deadline) : 'Not set'}
                </span>
              </div>
            </div>
          </div>
          {project.description && (
            <p className="text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              {project.description}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/kanban?project=${project._id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Columns3 className="w-4 h-4" /> Kanban Board
          </Link>
          <button
            onClick={() => setEditProjectOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Pencil className="w-3.5 h-3.5" /> Edit
          </button>
          <button
            onClick={handleDeleteProject}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-500/20 text-rose-600 dark:text-rose-400 bg-rose-500/5 text-xs font-medium hover:bg-rose-500/10"
          >
            <Trash2 className="w-3.5 h-3.5" /> Delete
          </button>
          <button
            onClick={() => {
              setSelectedTask(null);
              setTaskModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium shadow-sm"
          >
            <Plus className="w-4 h-4" /> Add Task
          </button>
        </div>
      </div>

      {/* Progress Strip */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <span className="text-sm font-semibold">Overall Progress</span>
          <span className="text-sm font-bold text-indigo-600 dark:text-indigo-400">{stats.progress}%</span>
        </div>
        <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden mb-4">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{ width: `${stats.progress}%`, backgroundColor: project.color || '#6366f1' }}
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40">
            <p className="text-lg font-bold">{stats.todo}</p>
            <p className="text-[11px] text-slate-500">To Do</p>
          </div>
          <div className="p-2.5 rounded-xl bg-indigo-500/5">
            <p className="text-lg font-bold text-indigo-600 dark:text-indigo-400">{stats.in_progress}</p>
            <p className="text-[11px] text-slate-500">In Progress</p>
          </div>
          <div className="p-2.5 rounded-xl bg-amber-500/5">
            <p className="text-lg font-bold text-amber-600 dark:text-amber-400">{stats.review}</p>
            <p className="text-[11px] text-slate-500">Review</p>
          </div>
          <div className="p-2.5 rounded-xl bg-emerald-500/5">
            <p className="text-lg font-bold text-emerald-600 dark:text-emerald-400">{stats.completed}</p>
            <p className="text-[11px] text-slate-500">Completed</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Tasks Table */}
        <div className="lg:col-span-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold">Project Tasks ({tasks.length})</h2>
          </div>
          {tasks.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">
              No tasks in this project yet. Click "Add Task" to create one.
            </p>
          ) : (
            <div className="space-y-2.5">
              {tasks.map((t) => {
                const st = TASK_STATUS_CONFIG[t.status];
                const pr = PRIORITY_CONFIG[t.priority];
                return (
                  <button
                    key={t._id}
                    onClick={() => {
                      setSelectedTask(t);
                      setTaskModalOpen(true);
                    }}
                    className="w-full text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl border border-slate-200/70 dark:border-slate-800 hover:border-indigo-500/40 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-all"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">{t.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Due {t.dueDate ? formatDate(t.dueDate) : 'No due date'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${st.badgeClass}`}>
                        {st.label}
                      </span>
                      <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${pr.badgeClass}`}>
                        {pr.label}
                      </span>
                      {t.assignee && (
                        <Avatar name={t.assignee.name} color={t.assignee.avatarColor} size="xs" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Members & Activity */}
        <div className="space-y-6">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-card">
            <h2 className="text-base font-semibold flex items-center gap-2 mb-4">
              <Users className="w-4 h-4 text-indigo-500" />
              Team Members ({project.members.length})
            </h2>
            <div className="space-y-3 mb-4">
              {project.members.map((m) => (
                <div key={m.user._id} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Avatar name={m.user.name} color={m.user.avatarColor} size="sm" />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{m.user.name}</p>
                      <p className="text-[11px] text-slate-500 capitalize truncate">{m.role}</p>
                    </div>
                  </div>
                  {m.user._id !== project.owner._id && (
                    <button
                      onClick={() => handleRemoveMember(m.user._id)}
                      className="p-1 text-slate-400 hover:text-rose-500"
                      title="Remove member"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>

            {availableUsers.length > 0 && (
              <div className="flex gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <select
                  value={selectedNewMember}
                  onChange={(e) => setSelectedNewMember(e.target.value)}
                  className="flex-1 min-w-0 rounded-xl border bg-slate-50 dark:bg-slate-950 px-2.5 py-2 text-xs outline-none"
                >
                  <option value="">Add member...</option>
                  {availableUsers.map((u) => (
                    <option key={u._id} value={u._id}>
                      {u.name}
                    </option>
                  ))}
                </select>
                <button
                  onClick={handleAddMember}
                  disabled={!selectedNewMember}
                  className="inline-flex items-center justify-center px-3 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 disabled:opacity-50"
                  title="Add member"
                >
                  <UserPlus className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-card">
            <h2 className="text-base font-semibold flex items-center gap-2 mb-4">
              <ActivityIcon className="w-4 h-4 text-indigo-500" />
              Activity History
            </h2>
            <div className="space-y-3 max-h-72 overflow-y-auto scrollbar-thin">
              {activities.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">No activity yet.</p>
              ) : (
                activities.map((a) => (
                  <div key={a._id} className="flex items-start gap-2.5">
                    <Avatar name={a.actor?.name} color={a.actor?.avatarColor} size="xs" className="mt-0.5" />
                    <div className="min-w-0">
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                        {a.description}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {formatRelativeTime(a.createdAt)}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <ProjectModal
        isOpen={editProjectOpen}
        onClose={() => setEditProjectOpen(false)}
        project={project}
        users={users}
        onSaved={() => fetchDetails()}
      />

      <TaskModal
        isOpen={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        task={selectedTask}
        projects={[project]}
        users={users}
        defaultProjectId={project._id}
        onSaved={() => fetchDetails()}
        onDeleted={() => fetchDetails()}
      />
    </div>
  );
};
