import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus,
  Search,
  FolderKanban,
  Calendar,
  Pencil,
  Trash2,
  Loader2,
  ArrowUpRight,
} from 'lucide-react';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { Avatar } from '../components/Avatar';
import { EmptyState } from '../components/EmptyState';
import { ProjectModal } from '../components/ProjectModal';
import {
  PRIORITY_CONFIG,
  PROJECT_STATUS_CONFIG,
  extractErrorMessage,
  formatDate,
} from '../utils/format';
import type { Project, User } from '../types';

export const ProjectsPage: React.FC = () => {
  const { showToast } = useToast();
  const [projects, setProjects] = useState<Project[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);

  const debouncedSearch = useDebounce(search, 250);

  const fetchProjects = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (statusFilter) params.status = statusFilter;
      if (priorityFilter) params.priority = priorityFilter;
      const { data } = await api.get('/projects', { params });
      setProjects(data.data.projects || []);
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to load projects.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, priorityFilter, showToast]);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    api
      .get('/users')
      .then(({ data }) => setUsers(data.data.users || []))
      .catch(() => {});
  }, []);

  const handleDelete = async (project: Project) => {
    if (!window.confirm(`Delete "${project.name}" and all its tasks? This cannot be undone.`)) {
      return;
    }
    try {
      await api.delete(`/projects/${project._id}`);
      setProjects((prev) => prev.filter((p) => p._id !== project._id));
      showToast('Project deleted.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Could not delete project.'), 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Create, filter, and track progress across all active initiatives.
          </p>
        </div>
        <button
          onClick={() => {
            setEditingProject(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" /> New Project
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search projects by name, key, or tag..."
            className="w-full rounded-xl border bg-white dark:bg-slate-900 pl-10 pr-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
        >
          <option value="">All Statuses</option>
          <option value="planning">Planning</option>
          <option value="active">Active</option>
          <option value="on_hold">On Hold</option>
          <option value="completed">Completed</option>
          <option value="archived">Archived</option>
        </select>
        <select
          value={priorityFilter}
          onChange={(e) => setPriorityFilter(e.target.value)}
          className="rounded-xl border bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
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
      ) : projects.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No projects found"
          description="Create your first project or adjust your search filters."
          action={
            <button
              onClick={() => {
                setEditingProject(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500"
            >
              <Plus className="w-4 h-4" /> Create Project
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {projects.map((project) => {
            const statusCfg = PROJECT_STATUS_CONFIG[project.status];
            const prioCfg = PRIORITY_CONFIG[project.priority];
            const stats = project.taskStats || { total: 0, completed: 0, progress: 0, overdue: 0 };

            return (
              <div
                key={project._id}
                className="group rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-card hover:border-indigo-500/40 transition-all flex flex-col"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-white text-xs font-bold shrink-0"
                      style={{ backgroundColor: project.color || '#6366f1' }}
                    >
                      {project.key}
                    </div>
                    <div className="min-w-0">
                      <Link
                        to={`/projects/${project._id}`}
                        className="text-sm font-semibold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 truncate flex items-center gap-1"
                      >
                        <span className="truncate">{project.name}</span>
                        <ArrowUpRight className="w-3.5 h-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                      </Link>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        Owner: {project.owner?.name}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => {
                        setEditingProject(project);
                        setModalOpen(true);
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-500 hover:bg-indigo-500/10"
                      title="Edit project"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(project)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                      title="Delete project"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mb-4 flex-1">
                  {project.description || 'No description provided yet.'}
                </p>

                <div className="flex flex-wrap items-center gap-2 mb-4">
                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${statusCfg.badgeClass}`}>
                    {statusCfg.label}
                  </span>
                  <span className={`text-[11px] font-medium px-2 py-0.5 rounded-full border ${prioCfg.badgeClass}`}>
                    {prioCfg.label}
                  </span>
                  {stats.overdue > 0 && (
                    <span className="text-[11px] font-medium px-2 py-0.5 rounded-full border bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20">
                      {stats.overdue} overdue
                    </span>
                  )}
                </div>

                <div className="mb-4">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-slate-500 dark:text-slate-400">Progress</span>
                    <span className="font-semibold">
                      {stats.completed}/{stats.total} ({stats.progress}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${stats.progress}%`, backgroundColor: project.color || '#6366f1' }}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex -space-x-2">
                    {project.members.slice(0, 4).map((m) => (
                      <Avatar
                        key={m.user._id}
                        name={m.user.name}
                        color={m.user.avatarColor}
                        size="xs"
                        className="ring-2 ring-white dark:ring-slate-900"
                      />
                    ))}
                    {project.members.length > 4 && (
                      <div className="w-6 h-6 rounded-full bg-slate-200 dark:bg-slate-700 text-[10px] font-semibold flex items-center justify-center ring-2 ring-white dark:ring-slate-900">
                        +{project.members.length - 4}
                      </div>
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{project.deadline ? formatDate(project.deadline) : 'No deadline'}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ProjectModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        project={editingProject}
        users={users}
        onSaved={() => fetchProjects()}
      />
    </div>
  );
};
