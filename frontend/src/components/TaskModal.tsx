import React, { useEffect, useState } from 'react';
import {
  Loader2,
  Send,
  Trash2,
  MessageSquare,
  Calendar,
  Clock,
  Tag,
} from 'lucide-react';
import { Modal } from './Modal';
import { Avatar } from './Avatar';
import api from '../services/api';
import { getSocket } from '../services/socket';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import {
  extractErrorMessage,
  formatRelativeTime,
  toDateInputValue,
} from '../utils/format';
import type { Comment, Priority, Project, Task, TaskStatus, User } from '../types';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved: (task: Task) => void;
  onDeleted?: (taskId: string) => void;
  task?: Task | null;
  projects: Project[];
  users: User[];
  defaultProjectId?: string;
  defaultStatus?: TaskStatus;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  onDeleted,
  task,
  projects,
  users,
  defaultProjectId,
  defaultStatus = 'todo',
}) => {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const [status, setStatus] = useState<TaskStatus>('todo');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [labels, setLabels] = useState('');
  const [estimatedHours, setEstimatedHours] = useState('0');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const [comments, setComments] = useState<Comment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);
  const [sendingComment, setSendingComment] = useState(false);

  useEffect(() => {
    if (!isOpen) return;

    if (task) {
      setTitle(task.title);
      setDescription(task.description || '');
      const pid = typeof task.project === 'string' ? task.project : task.project?._id || '';
      setProjectId(pid);
      setAssigneeId(task.assignee?._id || '');
      setPriority(task.priority);
      setStatus(task.status);
      setStartDate(toDateInputValue(task.startDate));
      setDueDate(toDateInputValue(task.dueDate));
      setLabels((task.labels || []).join(', '));
      setEstimatedHours(String(task.estimatedHours || 0));

      setLoadingComments(true);
      api
        .get(`/tasks/${task._id}/comments`)
        .then(({ data }) => setComments(data.data.comments || []))
        .catch(() => setComments([]))
        .finally(() => setLoadingComments(false));
    } else {
      setTitle('');
      setDescription('');
      setProjectId(defaultProjectId || projects[0]?._id || '');
      setAssigneeId('');
      setPriority('medium');
      setStatus(defaultStatus);
      setStartDate('');
      setDueDate('');
      setLabels('');
      setEstimatedHours('0');
      setComments([]);
      setCommentText('');
    }
  }, [task, isOpen, defaultProjectId, defaultStatus, projects]);

  useEffect(() => {
    if (!isOpen || !task) return;
    const socket = getSocket();
    if (!socket) return;

    const handleCommentCreated = (payload: { taskId: string; comment: Comment }) => {
      if (payload.taskId === task._id) {
        setComments((prev) => {
          if (prev.some((c) => c._id === payload.comment._id)) return prev;
          return [...prev, payload.comment];
        });
      }
    };

    const handleCommentDeleted = (payload: { taskId: string; commentId: string }) => {
      if (payload.taskId === task._id) {
        setComments((prev) => prev.filter((c) => c._id !== payload.commentId));
      }
    };

    socket.on('comment:created', handleCommentCreated);
    socket.on('comment:deleted', handleCommentDeleted);
    return () => {
      socket.off('comment:created', handleCommentCreated);
      socket.off('comment:deleted', handleCommentDeleted);
    };
  }, [isOpen, task]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Task title is required.', 'error');
      return;
    }
    if (!projectId) {
      showToast('Please select a project.', 'error');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        description: description.trim(),
        project: projectId,
        assignee: assigneeId || null,
        priority,
        status,
        startDate: startDate || null,
        dueDate: dueDate || null,
        labels: labels
          .split(',')
          .map((l) => l.trim())
          .filter(Boolean),
        estimatedHours: Number(estimatedHours) || 0,
      };

      const { data } = task
        ? await api.put(`/tasks/${task._id}`, payload)
        : await api.post('/tasks', payload);

      showToast(task ? 'Task updated.' : 'Task created.', 'success');
      onSaved(data.data.task);
      onClose();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to save task.'), 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!task) return;
    if (!window.confirm(`Delete task "${task.title}"? This action cannot be undone.`)) return;

    setDeleting(true);
    try {
      await api.delete(`/tasks/${task._id}`);
      showToast('Task deleted.', 'success');
      onDeleted?.(task._id);
      onClose();
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to delete task.'), 'error');
    } finally {
      setDeleting(false);
    }
  };

  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!task || !commentText.trim()) return;
    setSendingComment(true);
    try {
      const { data } = await api.post(`/tasks/${task._id}/comments`, {
        content: commentText.trim(),
      });
      setComments((prev) => {
        if (prev.some((c) => c._id === data.data.comment._id)) return prev;
        return [...prev, data.data.comment];
      });
      setCommentText('');
      showToast('Comment posted.', 'success');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to post comment.'), 'error');
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      await api.delete(`/comments/${commentId}`);
      setComments((prev) => prev.filter((c) => c._id !== commentId));
      showToast('Comment deleted.', 'info');
    } catch (err) {
      showToast(extractErrorMessage(err, 'Failed to delete comment.'), 'error');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={task ? 'Task Details' : 'Create New Task'}
      subtitle={task ? `Created ${formatRelativeTime(task.createdAt)}` : 'Assign work, set priority, and schedule deadlines'}
      size="xl"
    >
      <div className={task ? 'grid grid-cols-1 lg:grid-cols-5 gap-6' : ''}>
        <form
          onSubmit={handleSubmit}
          className={task ? 'lg:col-span-3 space-y-4' : 'space-y-4'}
        >
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Task Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Implement OAuth callback handler"
              className="w-full rounded-xl border bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add acceptance criteria, links, or implementation notes..."
              className="w-full rounded-xl border bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40 focus:border-indigo-500 resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Project *
              </label>
              <select
                required
                disabled={!!task}
                value={projectId}
                onChange={(e) => setProjectId(e.target.value)}
                className="w-full rounded-xl border bg-white dark:bg-slate-950 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40 disabled:opacity-60"
              >
                <option value="">Select project</option>
                {projects.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.name} ({p.key})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Assignee
              </label>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full rounded-xl border bg-white dark:bg-slate-950 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u._id} value={u._id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
                className="w-full rounded-xl border bg-white dark:bg-slate-950 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                <option value="todo">To Do</option>
                <option value="in_progress">In Progress</option>
                <option value="review">Review</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Priority
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
                className="w-full rounded-xl border bg-white dark:bg-slate-950 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
            <div className="col-span-2 sm:col-span-1">
              <label className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                <Clock className="w-3.5 h-3.5" /> Est. Hours
              </label>
              <input
                type="number"
                min={0}
                step={0.5}
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(e.target.value)}
                className="w-full rounded-xl border bg-white dark:bg-slate-950 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                <Calendar className="w-3.5 h-3.5" /> Start Date
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full rounded-xl border bg-white dark:bg-slate-950 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
            <div>
              <label className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                <Calendar className="w-3.5 h-3.5" /> Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full rounded-xl border bg-white dark:bg-slate-950 px-3 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              <Tag className="w-3.5 h-3.5" /> Labels (comma separated)
            </label>
            <input
              type="text"
              value={labels}
              onChange={(e) => setLabels(e.target.value)}
              placeholder="Backend, Bug, Sprint 4"
              className="w-full rounded-xl border bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm outline-none focus:ring-2 focus:ring-indigo-500/40"
            />
          </div>

          <div className="flex items-center justify-between gap-3 pt-3 border-t">
            {task ? (
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-500/10 transition-colors disabled:opacity-50"
              >
                {deleting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                Delete Task
              </button>
            ) : (
              <div />
            )}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl text-sm font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm disabled:opacity-60 transition-colors"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {task ? 'Save Changes' : 'Create Task'}
              </button>
            </div>
          </div>
        </form>

        {task && (
          <div className="lg:col-span-2 flex flex-col border-t lg:border-t-0 lg:border-l border-slate-200 dark:border-slate-800 pt-5 lg:pt-0 lg:pl-6">
            <div className="flex items-center gap-2 mb-3">
              <MessageSquare className="w-4 h-4 text-indigo-500" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Comments ({comments.length})
              </h3>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto scrollbar-thin max-h-72 pr-1 mb-4">
              {loadingComments ? (
                <div className="flex items-center justify-center py-8 text-slate-400">
                  <Loader2 className="w-5 h-5 animate-spin" />
                </div>
              ) : comments.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center rounded-xl border border-dashed border-slate-200 dark:border-slate-800">
                  No comments yet. Start the discussion below.
                </p>
              ) : (
                comments.map((comment) => (
                  <div
                    key={comment._id}
                    className="rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 p-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Avatar
                          name={comment.author?.name}
                          color={comment.author?.avatarColor}
                          size="xs"
                        />
                        <div>
                          <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {comment.author?.name}
                          </p>
                          <p className="text-[11px] text-slate-400">
                            {formatRelativeTime(comment.createdAt)}
                          </p>
                        </div>
                      </div>
                      {(user?._id === comment.author?._id || user?.role === 'admin') && (
                        <button
                          onClick={() => handleDeleteComment(comment._id)}
                          className="text-slate-400 hover:text-rose-500 p-1"
                          title="Delete comment"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-300 mt-2 leading-relaxed whitespace-pre-wrap">
                      {comment.content}
                    </p>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleAddComment} className="mt-auto">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  className="flex-1 rounded-xl border bg-white dark:bg-slate-950 px-3 py-2 text-xs outline-none focus:ring-2 focus:ring-indigo-500/40"
                />
                <button
                  type="submit"
                  disabled={sendingComment || !commentText.trim()}
                  className="inline-flex items-center justify-center px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50 transition-colors"
                  aria-label="Send comment"
                >
                  {sendingComment ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </Modal>
  );
};
