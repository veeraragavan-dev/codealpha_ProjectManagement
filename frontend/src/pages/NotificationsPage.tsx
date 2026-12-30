import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Check, Trash2, Loader2 } from 'lucide-react';
import { useNotifications } from '../context/NotificationContext';
import { Avatar } from '../components/Avatar';
import { EmptyState } from '../components/EmptyState';
import { formatRelativeTime } from '../utils/format';

export const NotificationsPage: React.FC = () => {
  const navigate = useNavigate();
  const { notifications, unreadCount, loading, markAsRead, markAllAsRead, deleteNotification } =
    useNotifications();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const visible =
    filter === 'unread' ? notifications.filter((n) => !n.read) : notifications;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Notifications</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Real-time alerts for task assignments, comments, and status updates.
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllAsRead}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium shadow-sm"
          >
            <CheckCheck className="w-4 h-4" /> Mark all as read ({unreadCount})
          </button>
        )}
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={() => setFilter('all')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors ${
            filter === 'all'
              ? 'bg-indigo-600 text-white'
              : 'bg-white dark:bg-slate-900 border text-slate-600 dark:text-slate-300'
          }`}
        >
          All ({notifications.length})
        </button>
        <button
          onClick={() => setFilter('unread')}
          className={`px-3.5 py-1.5 rounded-xl text-xs font-medium transition-colors ${
            filter === 'unread'
              ? 'bg-indigo-600 text-white'
              : 'bg-white dark:bg-slate-900 border text-slate-600 dark:text-slate-300'
          }`}
        >
          Unread ({unreadCount})
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
        </div>
      ) : visible.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="No notifications"
          description={
            filter === 'unread'
              ? 'You have read all your notifications.'
              : 'Real-time updates will appear here as your team collaborates.'
          }
        />
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden shadow-card">
          {visible.map((n) => (
            <div
              key={n._id}
              className={`p-4 flex items-start gap-3.5 transition-colors ${
                !n.read ? 'bg-indigo-500/5' : ''
              }`}
            >
              <Avatar name={n.actor?.name} color={n.actor?.avatarColor} size="md" />
              <div
                className="min-w-0 flex-1 cursor-pointer"
                onClick={() => {
                  if (!n.read) markAsRead(n._id);
                  if (n.project?._id) navigate(`/projects/${n.project._id}`);
                }}
              >
                <div className="flex items-center gap-2">
                  <p className="text-sm font-semibold">{n.title}</p>
                  {!n.read && (
                    <span className="w-2 h-2 rounded-full bg-indigo-500 shrink-0" />
                  )}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {n.message}
                </p>
                <p className="text-[11px] text-slate-400 mt-1">
                  {formatRelativeTime(n.createdAt)}
                  {n.project?.name ? ` · ${n.project.name}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!n.read && (
                  <button
                    onClick={() => markAsRead(n._id)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-500 hover:bg-indigo-500/10"
                    title="Mark as read"
                  >
                    <Check className="w-4 h-4" />
                  </button>
                )}
                <button
                  onClick={() => deleteNotification(n._id)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                  title="Delete"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
