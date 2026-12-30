import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  FolderKanban,
  CheckSquare,
  CheckCircle2,
  Clock,
  AlertTriangle,
  ArrowRight,
  Loader2,
  Calendar,
  Activity as ActivityIcon,
} from 'lucide-react';
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from 'recharts';
import api from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { Avatar } from '../components/Avatar';
import {
  PRIORITY_CONFIG,
  formatRelativeTime,
  formatShortDate,
} from '../utils/format';
import type { DashboardData } from '../types';

export const DashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchDashboard = useCallback(async () => {
    try {
      const res = await api.get('/dashboard/stats');
      setData(res.data.data);
      setError('');
    } catch {
      setError('Failed to load dashboard statistics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
    const socket = getSocket();
    if (!socket) return;

    const refresh = () => fetchDashboard();
    socket.on('task:created', refresh);
    socket.on('task:updated', refresh);
    socket.on('task:deleted', refresh);
    socket.on('project:created', refresh);
    socket.on('activity:new', refresh);

    return () => {
      socket.off('task:created', refresh);
      socket.off('task:updated', refresh);
      socket.off('task:deleted', refresh);
      socket.off('project:created', refresh);
      socket.off('activity:new', refresh);
    };
  }, [fetchDashboard]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-8 text-center">
        <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{error || 'No data available.'}</p>
        <button
          onClick={fetchDashboard}
          className="mt-4 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-500"
        >
          Retry
        </button>
      </div>
    );
  }

  const { summary, statusBreakdown, priorityBreakdown, projectProgress, upcomingDeadlines, recentActivities } = data;

  const statCards = [
    {
      label: 'Total Projects',
      value: summary.totalProjects,
      sub: `${summary.teamCount} team members`,
      icon: FolderKanban,
      color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-500/10',
    },
    {
      label: 'Total Tasks',
      value: summary.totalTasks,
      sub: `${summary.completionRate}% completion rate`,
      icon: CheckSquare,
      color: 'text-blue-600 dark:text-blue-400 bg-blue-500/10',
    },
    {
      label: 'Completed Tasks',
      value: summary.completedTasks,
      sub: 'Shipped & verified',
      icon: CheckCircle2,
      color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-500/10',
    },
    {
      label: 'Pending Tasks',
      value: summary.pendingTasks,
      sub: `${summary.inProgressTasks} in progress`,
      icon: Clock,
      color: 'text-amber-600 dark:text-amber-400 bg-amber-500/10',
    },
    {
      label: 'Overdue Tasks',
      value: summary.overdueTasks,
      sub: summary.overdueTasks > 0 ? 'Needs attention' : 'All on schedule',
      icon: AlertTriangle,
      color: 'text-rose-600 dark:text-rose-400 bg-rose-500/10',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Welcome back, {user?.name?.split(' ')[0]}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Here is an overview of your projects, tasks, and team activity.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/kanban"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            Open Kanban Board
          </Link>
          <Link
            to="/projects"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium shadow-sm transition-colors"
          >
            View Projects <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-card hover:border-indigo-500/30 transition-colors"
            >
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {card.label}
                </span>
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${card.color}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <p className="text-2xl font-bold tracking-tight">{card.value}</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{card.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold">Task Status Distribution</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Breakdown across Kanban columns
              </p>
            </div>
          </div>
          {summary.totalTasks === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">No tasks created yet.</p>
          ) : (
            <div className="h-64 flex flex-col sm:flex-row items-center gap-4">
              <div className="flex-1 w-full h-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={statusBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={58}
                      outerRadius={88}
                      paddingAngle={4}
                    >
                      {statusBreakdown.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        border: '1px solid #334155',
                        borderRadius: '10px',
                        color: '#f8fafc',
                        fontSize: '12px',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="flex sm:flex-col flex-wrap gap-3 sm:w-36">
                {statusBreakdown.map((item) => (
                  <div key={item.key} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      {item.name}
                    </span>
                    <span className="font-semibold">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold">Tasks by Priority</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Current workload priority spread
              </p>
            </div>
          </div>
          {summary.totalTasks === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">No tasks created yet.</p>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={priorityBreakdown} barSize={38}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    cursor={{ fill: 'rgba(99,102,241,0.08)' }}
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: '10px',
                      color: '#f8fafc',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="value" radius={[8, 8, 0, 0]}>
                    {priorityBreakdown.map((entry) => (
                      <Cell key={entry.key} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Grid: Project Progress, Upcoming Deadlines, Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold">Project Progress</h2>
            <Link to="/projects" className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
              See all
            </Link>
          </div>
          <div className="space-y-4">
            {projectProgress.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No projects yet.</p>
            ) : (
              projectProgress.slice(0, 5).map((p) => (
                <Link
                  key={p._id}
                  to={`/projects/${p._id}`}
                  className="block group"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium group-hover:text-indigo-500 transition-colors truncate pr-2">
                      {p.name}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 shrink-0">
                      {p.completedTasks}/{p.totalTasks} ({p.progress}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${p.progress}%`, backgroundColor: p.color || '#6366f1' }}
                    />
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-500" />
              Upcoming Deadlines
            </h2>
            <Link to="/calendar" className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline">
              Calendar
            </Link>
          </div>
          <div className="space-y-3">
            {upcomingDeadlines.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No upcoming deadlines in the next 14 days.</p>
            ) : (
              upcomingDeadlines.slice(0, 5).map((t) => {
                const prio = PRIORITY_CONFIG[t.priority];
                const proj = typeof t.project === 'object' ? t.project : null;
                return (
                  <div
                    key={t._id}
                    className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/40"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">{t.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {proj?.name || 'Project'} · Due {formatShortDate(t.dueDate)}
                      </p>
                    </div>
                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border shrink-0 ${prio.badgeClass}`}>
                      {prio.label}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-card">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <ActivityIcon className="w-4 h-4 text-indigo-500" />
              Recent Activity
            </h2>
          </div>
          <div className="space-y-3">
            {recentActivities.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No recent activity logged yet.</p>
            ) : (
              recentActivities.slice(0, 6).map((act) => (
                <div key={act._id} className="flex items-start gap-2.5">
                  <Avatar name={act.actor?.name} color={act.actor?.avatarColor} size="xs" className="mt-0.5" />
                  <div className="min-w-0">
                    <p className="text-xs text-slate-700 dark:text-slate-300 leading-snug">
                      {act.description}
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      {formatRelativeTime(act.createdAt)}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
