const Task = require('../models/Task');
const Project = require('../models/Project');
const Comment = require('../models/Comment');
const User = require('../models/User');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const { createNotification, notifyMany, recordActivity } = require('../services/notificationService');
const { emitToProject, emitToWorkspace } = require('../socket/socket');
const { isProjectMember } = require('./projectController');

const STATUS_LABELS = {
  todo: 'To Do',
  in_progress: 'In Progress',
  review: 'Review',
  completed: 'Completed',
};

const populateTask = (query) =>
  query
    .populate('project', 'name key color status owner members')
    .populate('assignee', 'name email jobTitle avatarColor avatarUrl')
    .populate('createdBy', 'name email jobTitle avatarColor avatarUrl');

async function getAccessibleProjectIds(user) {
  if (user.role === 'admin') {
    const all = await Project.find().select('_id');
    return all.map((p) => p._id);
  }
  const projects = await Project.find({
    $or: [{ owner: user._id }, { 'members.user': user._id }],
  }).select('_id');
  return projects.map((p) => p._id);
}

const listTasks = asyncHandler(async (req, res) => {
  const {
    project,
    status,
    priority,
    assignee,
    mine,
    search = '',
    overdue,
    sort = 'order',
  } = req.query;

  const query = {};
  const accessibleIds = await getAccessibleProjectIds(req.user);

  if (project) {
    if (!accessibleIds.some((id) => id.toString() === project)) {
      throw new ApiError(403, 'You do not have access to this project.');
    }
    query.project = project;
  } else {
    query.project = { $in: accessibleIds };
  }

  if (status) query.status = status;
  if (priority) query.priority = priority;
  if (mine === 'true') {
    query.assignee = req.user._id;
  } else if (assignee === 'unassigned') {
    query.assignee = null;
  } else if (assignee) {
    query.assignee = assignee;
  }

  if (overdue === 'true') {
    query.status = { $ne: 'completed' };
    query.dueDate = { $lt: new Date(), $ne: null };
  }

  if (search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    query.$or = [{ title: regex }, { description: regex }, { labels: regex }];
  }

  const sortMap = {
    order: { status: 1, order: 1, createdAt: -1 },
    dueDate: { dueDate: 1, createdAt: -1 },
    '-dueDate': { dueDate: -1, createdAt: -1 },
    priority: { priority: 1, dueDate: 1 },
    createdAt: { createdAt: 1 },
    '-createdAt': { createdAt: -1 },
  };

  const tasks = await populateTask(Task.find(query).sort(sortMap[sort] || sortMap.order));

  // Attach comment counts
  const taskIds = tasks.map((t) => t._id);
  const commentCounts = await Comment.aggregate([
    { $match: { task: { $in: taskIds } } },
    { $group: { _id: '$task', count: { $sum: 1 } } },
  ]);
  const countMap = new Map(commentCounts.map((c) => [c._id.toString(), c.count]));

  const data = tasks.map((t) => ({
    ...t.toJSON(),
    commentCount: countMap.get(t._id.toString()) || 0,
  }));

  res.json({
    success: true,
    count: data.length,
    data: { tasks: data },
  });
});

const getTaskById = asyncHandler(async (req, res) => {
  const task = await populateTask(Task.findById(req.params.id));
  if (!task) {
    throw new ApiError(404, 'Task not found.');
  }

  if (!isProjectMember(task.project, req.user)) {
    throw new ApiError(403, 'You do not have access to this task.');
  }

  const comments = await Comment.find({ task: task._id })
    .populate('author', 'name email jobTitle avatarColor avatarUrl')
    .sort({ createdAt: 1 });

  res.json({
    success: true,
    data: {
      task: {
        ...task.toJSON(),
        commentCount: comments.length,
      },
      comments,
    },
  });
});

const createTask = asyncHandler(async (req, res) => {
  const {
    title,
    description,
    project: projectId,
    assignee,
    priority,
    status,
    startDate,
    dueDate,
    labels,
    estimatedHours,
  } = req.body;

  const project = await Project.findById(projectId);
  if (!project) {
    throw new ApiError(404, 'Project not found.');
  }

  if (!isProjectMember(project, req.user)) {
    throw new ApiError(403, 'You do not have permission to add tasks to this project.');
  }

  if (assignee) {
    const assigneeUser = await User.findById(assignee);
    if (!assigneeUser) throw new ApiError(404, 'Assigned user not found.');
  }

  const taskStatus = status || 'todo';
  const countInColumn = await Task.countDocuments({ project: projectId, status: taskStatus });

  const task = await Task.create({
    title,
    description: description || '',
    project: projectId,
    assignee: assignee || null,
    createdBy: req.user._id,
    priority: priority || 'medium',
    status: taskStatus,
    order: countInColumn,
    startDate: startDate || null,
    dueDate: dueDate || null,
    labels: Array.isArray(labels) ? labels : [],
    estimatedHours: Number(estimatedHours) || 0,
  });

  const populated = await populateTask(Task.findById(task._id));
  const payload = { ...populated.toJSON(), commentCount: 0 };

  await recordActivity({
    actor: req.user._id,
    project: project._id,
    task: task._id,
    action: 'task_created',
    description: `${req.user.name} created task "${task.title}" in ${project.name}`,
  });

  if (assignee) {
    await createNotification({
      recipient: assignee,
      actor: req.user._id,
      type: 'task_assigned',
      title: 'New task assigned',
      message: `${req.user.name} assigned you "${task.title}" in ${project.name}.`,
      project: project._id,
      task: task._id,
    });
  }

  emitToProject(project._id, 'task:created', payload);
  emitToWorkspace('task:created', payload);

  res.status(201).json({
    success: true,
    message: 'Task created successfully.',
    data: { task: payload },
  });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) {
    throw new ApiError(404, 'Task not found.');
  }

  const project = await Project.findById(task.project);
  if (!project || !isProjectMember(project, req.user)) {
    throw new ApiError(403, 'You do not have permission to update this task.');
  }

  const previousStatus = task.status;
  const previousAssignee = task.assignee?.toString() || null;

  const allowedFields = [
    'title',
    'description',
    'assignee',
    'priority',
    'status',
    'order',
    'startDate',
    'dueDate',
    'labels',
    'estimatedHours',
  ];

  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      task[field] = req.body[field] === '' && ['assignee', 'startDate', 'dueDate'].includes(field)
        ? null
        : req.body[field];
    }
  }

  await task.save();

  const populated = await populateTask(Task.findById(task._id));
  const commentCount = await Comment.countDocuments({ task: task._id });
  const payload = { ...populated.toJSON(), commentCount };

  const newAssignee = task.assignee?.toString() || null;
  if (newAssignee && newAssignee !== previousAssignee) {
    await createNotification({
      recipient: newAssignee,
      actor: req.user._id,
      type: 'task_assigned',
      title: 'Task assigned to you',
      message: `${req.user.name} assigned "${task.title}" to you.`,
      project: project._id,
      task: task._id,
    });
    await recordActivity({
      actor: req.user._id,
      project: project._id,
      task: task._id,
      action: 'task_assigned',
      description: `${req.user.name} reassigned "${task.title}"`,
    });
  }

  if (previousStatus !== task.status) {
    await recordActivity({
      actor: req.user._id,
      project: project._id,
      task: task._id,
      action: 'task_status_updated',
      description: `${req.user.name} moved "${task.title}" from ${STATUS_LABELS[previousStatus]} to ${STATUS_LABELS[task.status]}`,
      metadata: { from: previousStatus, to: task.status },
    });

    await notifyMany([project.owner, task.assignee, task.createdBy], {
      actor: req.user._id,
      type: 'task_status_updated',
      title: 'Task status updated',
      message: `${req.user.name} moved "${task.title}" to ${STATUS_LABELS[task.status]}.`,
      project: project._id,
      task: task._id,
    });
  }

  emitToProject(project._id, 'task:updated', payload);
  emitToWorkspace('task:updated', payload);

  res.json({
    success: true,
    message: 'Task updated successfully.',
    data: { task: payload },
  });
});

const moveTask = asyncHandler(async (req, res) => {
  const { status, order } = req.body;
  const task = await Task.findById(req.params.id);
  if (!task) {
    throw new ApiError(404, 'Task not found.');
  }

  const project = await Project.findById(task.project);
  if (!project || !isProjectMember(project, req.user)) {
    throw new ApiError(403, 'You do not have permission to move this task.');
  }

  const previousStatus = task.status;
  task.status = status;
  if (typeof order === 'number') {
    task.order = order;
  }
  await task.save();

  const populated = await populateTask(Task.findById(task._id));
  const commentCount = await Comment.countDocuments({ task: task._id });
  const payload = { ...populated.toJSON(), commentCount };

  if (previousStatus !== status) {
    await recordActivity({
      actor: req.user._id,
      project: project._id,
      task: task._id,
      action: 'task_moved',
      description: `${req.user.name} moved "${task.title}" to ${STATUS_LABELS[status]}`,
      metadata: { from: previousStatus, to: status },
    });

    await notifyMany([project.owner, task.assignee, task.createdBy], {
      actor: req.user._id,
      type: 'task_status_updated',
      title: 'Task status updated',
      message: `${req.user.name} moved "${task.title}" to ${STATUS_LABELS[status]}.`,
      project: project._id,
      task: task._id,
    });
  }

  emitToProject(project._id, 'task:moved', {
    task: payload,
    previousStatus,
    newStatus: status,
  });
  emitToWorkspace('task:updated', payload);

  res.json({
    success: true,
    message: `Task moved to ${STATUS_LABELS[status]}.`,
    data: { task: payload },
  });
});

const deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) {
    throw new ApiError(404, 'Task not found.');
  }

  const project = await Project.findById(task.project);
  if (!project || !isProjectMember(project, req.user)) {
    throw new ApiError(403, 'You do not have permission to delete this task.');
  }

  await Promise.all([Comment.deleteMany({ task: task._id }), task.deleteOne()]);

  await recordActivity({
    actor: req.user._id,
    project: project._id,
    action: 'task_deleted',
    description: `${req.user.name} deleted task "${task.title}" from ${project.name}`,
  });

  emitToProject(project._id, 'task:deleted', { taskId: task._id.toString(), projectId: project._id.toString() });
  emitToWorkspace('task:deleted', { taskId: task._id.toString(), projectId: project._id.toString() });

  res.json({
    success: true,
    message: 'Task deleted successfully.',
  });
});

module.exports = {
  listTasks,
  getTaskById,
  createTask,
  updateTask,
  moveTask,
  deleteTask,
};
