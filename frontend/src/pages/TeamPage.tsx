import React, { useEffect, useState, useCallback } from 'react';
import { Search, Users, Mail, Briefcase, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useDebounce } from '../hooks/useDebounce';
import { Avatar } from '../components/Avatar';
import { EmptyState } from '../components/EmptyState';
import type { User } from '../types';

export const TeamPage: React.FC = () => {
  const [users, setUsers] = useState<User[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [loading, setLoading] = useState(true);

  const debouncedSearch = useDebounce(search, 250);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (roleFilter) params.role = roleFilter;
      const { data } = await api.get('/users', { params });
      setUsers(data.data.users || []);
    } catch {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, roleFilter]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Team Members</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          View team profiles, roles, active projects, and task completion metrics.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search team members by name, email, or department..."
            className="w-full rounded-xl border bg-white dark:bg-slate-900 pl-10 pr-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="rounded-xl border bg-white dark:bg-slate-900 px-3.5 py-2.5 text-sm outline-none"
        >
          <option value="">All Roles</option>
          <option value="admin">Admin</option>
          <option value="manager">Manager</option>
          <option value="member">Member</option>
        </select>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-500" />
        </div>
      ) : users.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No team members found"
          description="Try adjusting your search query or invite colleagues to register."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {users.map((member) => (
            <div
              key={member._id}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-card hover:border-indigo-500/30 transition-colors"
            >
              <div className="flex items-start gap-3.5 mb-4">
                <Avatar name={member.name} color={member.avatarColor} size="lg" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold truncate">{member.name}</h3>
                    <span className="text-[10px] font-semibold uppercase px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                      {member.role}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-1 truncate">
                    <Briefcase className="w-3.5 h-3.5 shrink-0" />
                    {member.jobTitle || 'Team Member'} · {member.department || 'General'}
                  </p>
                  <p className="text-xs text-slate-400 flex items-center gap-1 mt-0.5 truncate">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    {member.email}
                  </p>
                </div>
              </div>

              {member.bio && (
                <p className="text-xs text-slate-600 dark:text-slate-400 line-clamp-2 mb-4">
                  {member.bio}
                </p>
              )}

              <div className="grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 dark:border-slate-800 text-center">
                <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-800/40">
                  <p className="text-sm font-bold">{member.stats?.projectCount ?? 0}</p>
                  <p className="text-[10px] text-slate-500">Projects</p>
                </div>
                <div className="p-2 rounded-xl bg-indigo-500/5">
                  <p className="text-sm font-bold text-indigo-600 dark:text-indigo-400">
                    {member.stats?.activeTasks ?? 0}
                  </p>
                  <p className="text-[10px] text-slate-500">Active</p>
                </div>
                <div className="p-2 rounded-xl bg-emerald-500/5">
                  <p className="text-sm font-bold text-emerald-600 dark:text-emerald-400">
                    {member.stats?.completedTasks ?? 0}
                  </p>
                  <p className="text-[10px] text-slate-500">Done</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
