const Comment = require('../models/Comment');
const Task = require('../models/Task');
const Project = require('../models/Project');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const { notifyMany, recordActivity } = require('../services/notificationService');
const { emitToProject } = require('../socket/socket');
const { isProjectMember } = require('./projectController');

const listCommentsByTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.taskId);
  if (!task) {
    throw new ApiError(404, 'Task not found.');
  }

  const project = await Project.findById(task.project);
  if (!project || !isProjectMember(project, req.user)) {
    throw new ApiError(403, 'You do not have access to this task.');
  }

  const comments = await Comment.find({ task: task._id })
    .populate('author', 'name email jobTitle avatarColor avatarUrl')
    .sort({ createdAt: 1 });

  res.json({
    success: true,
    count: comments.length,
    data: { comments },
  });
});

const createComment = asyncHandler(async (req, res) => {
  const { content } = req.body;
  const task = await Task.findById(req.params.taskId);
  if (!task) {
    throw new ApiError(404, 'Task not found.');
  }

  const project = await Project.findById(task.project);
  if (!project || !isProjectMember(project, req.user)) {
    throw new ApiError(403, 'You do not have permission to comment on this task.');
  }

  const comment = await Comment.create({
    task: task._id,
    project: project._id,
    author: req.user._id,
    content,
  });

  const populated = await Comment.findById(comment._id).populate(
    'author',
    'name email jobTitle avatarColor avatarUrl'
  );

  await recordActivity({
    actor: req.user._id,
    project: project._id,
    task: task._id,
    action: 'comment_added',
    description: `${req.user.name} commented on "${task.title}"`,
  });

  await notifyMany([task.assignee, task.createdBy, project.owner], {
    actor: req.user._id,
    type: 'task_comment',
    title: 'New comment on task',
    message: `${req.user.name} commented on "${task.title}": "${content.slice(0, 80)}${content.length > 80 ? '...' : ''}"`,
    project: project._id,
    task: task._id,
  });

  emitToProject(project._id, 'comment:created', {
    taskId: task._id.toString(),
    comment: populated,
  });

  res.status(201).json({
    success: true,
    message: 'Comment added.',
    data: { comment: populated },
  });
});

const deleteComment = asyncHandler(async (req, res) => {
  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    throw new ApiError(404, 'Comment not found.');
  }

  if (req.user.role !== 'admin' && comment.author.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'You can only delete your own comments.');
  }

  await comment.deleteOne();

  emitToProject(comment.project, 'comment:deleted', {
    taskId: comment.task.toString(),
    commentId: comment._id.toString(),
  });

  res.json({
    success: true,
    message: 'Comment deleted.',
  });
});

module.exports = {
  listCommentsByTask,
  createComment,
  deleteComment,
};
