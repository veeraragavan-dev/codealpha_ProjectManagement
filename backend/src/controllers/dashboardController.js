const Project = require('../models/Project');
const Task = require('../models/Task');
const Activity = require('../models/Activity');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');

const getDashboardStats = asyncHandler(async (req, res) => {
  const projectFilter =
    req.user.role === 'admin'
      ? {}
      : { $or: [{ owner: req.user._id }, { 'members.user': req.user._id }] };

  const projects = await Project.find(projectFilter)
    .populate('owner', 'name email avatarColor avatarUrl')
    .sort({ createdAt: -1 });

  const projectIds = projects.map((p) => p._id);
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);

  const [tasks, activities, teamCount] = await Promise.all([
    Task.find({ project: { $in: projectIds } })
      .populate('project', 'name key color')
      .populate('assignee', 'name email avatarColor avatarUrl')
      .sort({ dueDate: 1 }),
    Activity.find({
      $or: [{ project: { $in: projectIds } }, { actor: req.user._id }],
    })
      .populate('actor', 'name email avatarColor avatarUrl')
      .populate('project', 'name key color')
      .populate('task', 'title status priority')
      .sort({ createdAt: -1 })
      .limit(15),
    User.countDocuments({ isActive: true }),
  ]);

  const totalProjects = projects.length;
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'completed').length;
  const inProgressTasks = tasks.filter((t) => t.status === 'in_progress').length;
  const reviewTasks = tasks.filter((t) => t.status === 'review').length;
  const todoTasks = tasks.filter((t) => t.status === 'todo').length;
  const pendingTasks = totalTasks - completedTasks;
  const overdueTasks = tasks.filter(
    (t) => t.status !== 'completed' && t.dueDate && new Date(t.dueDate) < now
  ).length;

  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const statusBreakdown = [
    { name: 'To Do', key: 'todo', value: todoTasks, color: '#64748b' },
    { name: 'In Progress', key: 'in_progress', value: inProgressTasks, color: '#6366f1' },
    { name: 'Review', key: 'review', value: reviewTasks, color: '#f59e0b' },
    { name: 'Completed', key: 'completed', value: completedTasks, color: '#10b981' },
  ];

  const priorityBreakdown = [
    { name: 'Low', key: 'low', value: tasks.filter((t) => t.priority === 'low').length, color: '#10b981' },
    { name: 'Medium', key: 'medium', value: tasks.filter((t) => t.priority === 'medium').length, color: '#3b82f6' },
    { name: 'High', key: 'high', value: tasks.filter((t) => t.priority === 'high').length, color: '#f59e0b' },
    { name: 'Urgent', key: 'urgent', value: tasks.filter((t) => t.priority === 'urgent').length, color: '#ef4444' },
  ];

  const projectProgress = projects.map((project) => {
    const projectTasks = tasks.filter((t) => t.project?._id?.toString() === project._id.toString());
    const done = projectTasks.filter((t) => t.status === 'completed').length;
    const progress = projectTasks.length > 0 ? Math.round((done / projectTasks.length) * 100) : 0;
    return {
      _id: project._id,
      name: project.name,
      key: project.key,
      color: project.color,
      status: project.status,
      deadline: project.deadline,
      totalTasks: projectTasks.length,
      completedTasks: done,
      progress,
    };
  });

  // Build workload per assignee for analytics
  const workloadMap = new Map();
  for (const task of tasks) {
    if (!task.assignee) continue;
    const id = task.assignee._id.toString();
    if (!workloadMap.has(id)) {
      workloadMap.set(id, {
        name: task.assignee.name,
        avatarColor: task.assignee.avatarColor,
        todo: 0,
        in_progress: 0,
        review: 0,
        completed: 0,
        total: 0,
      });
    }
    const entry = workloadMap.get(id);
    entry[task.status] = (entry[task.status] || 0) + 1;
    entry.total += 1;
  }

  const upcomingDeadlines = tasks
    .filter(
      (t) =>
        t.status !== 'completed' &&
        t.dueDate &&
        new Date(t.dueDate) >= new Date(now.setHours(0, 0, 0, 0)) &&
        new Date(t.dueDate) <= nextWeek
    )
    .slice(0, 8);

  const overdueList = tasks
    .filter((t) => t.status !== 'completed' && t.dueDate && new Date(t.dueDate) < new Date())
    .slice(0, 8);

  res.json({
    success: true,
    data: {
      summary: {
        totalProjects,
        totalTasks,
        completedTasks,
        pendingTasks,
        overdueTasks,
        inProgressTasks,
        reviewTasks,
        todoTasks,
        completionRate,
        teamCount,
      },
      statusBreakdown,
      priorityBreakdown,
      projectProgress,
      workload: Array.from(workloadMap.values()).sort((a, b) => b.total - a.total),
      upcomingDeadlines,
      overdueList,
      recentActivities: activities,
    },
  });
});

module.exports = { getDashboardStats };
