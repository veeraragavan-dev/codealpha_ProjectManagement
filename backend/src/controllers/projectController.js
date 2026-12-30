const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Activity = require('../models/Activity');
const User = require('../models/User');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');
const { createNotification, notifyMany, recordActivity } = require('../services/notificationService');
const { emitToWorkspace, emitToProject } = require('../socket/socket');

function generateKey(name) {
  const cleaned = name.replace(/[^a-zA-Z0-9\s]/g, '').trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return words
      .slice(0, 3)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
  }
  return cleaned.slice(0, 4).toUpperCase() || 'PRJ';
}

function isProjectMember(project, user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  if (project.owner.toString() === user._id.toString() || project.owner._id?.toString() === user._id.toString()) {
    return true;
  }
  return project.members.some((m) => (m.user._id || m.user).toString() === user._id.toString());
}

function canManageProject(project, user) {
  if (!user) return false;
  if (user.role === 'admin') return true;
  const ownerId = (project.owner._id || project.owner).toString();
  if (ownerId === user._id.toString()) return true;
  return project.members.some(
    (m) => (m.user._id || m.user).toString() === user._id.toString() && ['owner', 'manager'].includes(m.role)
  );
}

const populateProject = (query) =>
  query
    .populate('owner', 'name email jobTitle avatarColor avatarUrl role')
    .populate('members.user', 'name email jobTitle department avatarColor avatarUrl role');

async function attachTaskStats(projects) {
  const projectIds = projects.map((p) => p._id);
  const now = new Date();
  const stats = await Task.aggregate([
    { $match: { project: { $in: projectIds } } },
    {
      $group: {
        _id: '$project',
        total: { $sum: 1 },
        todo: { $sum: { $cond: [{ $eq: ['$status', 'todo'] }, 1, 0] } },
        in_progress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
        review: { $sum: { $cond: [{ $eq: ['$status', 'review'] }, 1, 0] } },
        completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
        overdue: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $ne: ['$status', 'completed'] },
                  { $ne: ['$dueDate', null] },
                  { $lt: ['$dueDate', now] },
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
  ]);

  const map = new Map(stats.map((s) => [s._id.toString(), s]));
  return projects.map((project) => {
    const obj = typeof project.toJSON === 'function' ? project.toJSON() : project;
    const s = map.get(obj._id.toString()) || {
      total: 0,
      todo: 0,
      in_progress: 0,
      review: 0,
      completed: 0,
      overdue: 0,
    };
    const progress = s.total > 0 ? Math.round((s.completed / s.total) * 100) : 0;
    return {
      ...obj,
      taskStats: {
        total: s.total,
        todo: s.todo,
        in_progress: s.in_progress,
        review: s.review,
        completed: s.completed,
        overdue: s.overdue,
        progress,
      },
    };
  });
}

const listProjects = asyncHandler(async (req, res) => {
  const { search = '', status = '', priority = '', sort = '-createdAt' } = req.query;
  const query = {};

  if (req.user.role !== 'admin') {
    query.$or = [{ owner: req.user._id }, { 'members.user': req.user._id }];
  }

  if (status) query.status = status;
  if (priority) query.priority = priority;
  if (search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    const searchCond = [{ name: regex }, { description: regex }, { key: regex }, { tags: regex }];
    if (query.$or) {
      query.$and = [{ $or: query.$or }, { $or: searchCond }];
      delete query.$or;
    } else {
      query.$or = searchCond;
    }
  }

  const allowedSorts = ['createdAt', '-createdAt', 'deadline', '-deadline', 'name', '-name'];
  const sortBy = allowedSorts.includes(sort) ? sort : '-createdAt';

  const projects = await populateProject(Project.find(query).sort(sortBy));
  const data = await attachTaskStats(projects);

  res.json({
    success: true,
    count: data.length,
    data: { projects: data },
  });
});

const getProjectById = asyncHandler(async (req, res) => {
  const project = await populateProject(Project.findById(req.params.id));
  if (!project) {
    throw new ApiError(404, 'Project not found.');
  }

  if (!isProjectMember(project, req.user)) {
    throw new ApiError(403, 'You do not have access to this project.');
  }

  const [enriched] = await attachTaskStats([project]);
  const [tasks, activities] = await Promise.all([
    Task.find({ project: project._id })
      .populate('assignee', 'name email jobTitle avatarColor avatarUrl')
      .populate('createdBy', 'name email avatarColor avatarUrl')
      .sort({ status: 1, order: 1, createdAt: -1 }),
    Activity.find({ project: project._id })
      .populate('actor', 'name email avatarColor avatarUrl')
      .populate('task', 'title status priority')
      .sort({ createdAt: -1 })
      .limit(30),
  ]);

  res.json({
    success: true,
    data: {
      project: enriched,
      tasks,
      activities,
    },
  });
});

const createProject = asyncHandler(async (req, res) => {
  const { name, key, description, status, priority, color, owner, members = [], startDate, deadline, tags } = req.body;

  const ownerId = owner || req.user._id;
  const memberEntries = [];
  const seen = new Set([ownerId.toString()]);

  memberEntries.push({ user: ownerId, role: 'owner' });

  for (const m of members) {
    const uid = typeof m === 'string' ? m : m.user;
    if (uid && !seen.has(uid.toString())) {
      seen.add(uid.toString());
      memberEntries.push({
        user: uid,
        role: typeof m === 'object' && m.role ? m.role : 'member',
      });
    }
  }

  if (!seen.has(req.user._id.toString())) {
    memberEntries.push({ user: req.user._id, role: 'manager' });
    seen.add(req.user._id.toString());
  }

  const project = await Project.create({
    name,
    key: key || generateKey(name),
    description: description || '',
    status: status || 'active',
    priority: priority || 'medium',
    color: color || '#6366f1',
    owner: ownerId,
    members: memberEntries,
    startDate: startDate || new Date(),
    deadline: deadline || null,
    tags: Array.isArray(tags) ? tags : [],
  });

  const populated = await populateProject(Project.findById(project._id));
  const [enriched] = await attachTaskStats([populated]);

  await recordActivity({
    actor: req.user._id,
    project: project._id,
    action: 'project_created',
    description: `${req.user.name} created project "${project.name}"`,
  });

  await notifyMany(
    memberEntries.map((m) => m.user),
    {
      actor: req.user._id,
      type: 'project_created',
      title: 'Added to new project',
      message: `${req.user.name} added you to project "${project.name}".`,
      project: project._id,
    }
  );

  emitToWorkspace('project:created', enriched);

  res.status(201).json({
    success: true,
    message: 'Project created successfully.',
    data: { project: enriched },
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new ApiError(404, 'Project not found.');
  }

  if (!canManageProject(project, req.user)) {
    throw new ApiError(403, 'Only project owners, managers, or admins can update this project.');
  }

  const allowed = ['name', 'key', 'description', 'status', 'priority', 'color', 'startDate', 'deadline', 'tags'];
  for (const field of allowed) {
    if (req.body[field] !== undefined) {
      project[field] = req.body[field];
    }
  }

  if (req.body.owner && req.body.owner !== project.owner.toString()) {
    const newOwner = await User.findById(req.body.owner);
    if (!newOwner) throw new ApiError(404, 'Selected owner user not found.');
    project.owner = newOwner._id;
    const existingMember = project.members.find((m) => m.user.toString() === newOwner._id.toString());
    if (existingMember) {
      existingMember.role = 'owner';
    } else {
      project.members.push({ user: newOwner._id, role: 'owner' });
    }
  }

  await project.save();
  const populated = await populateProject(Project.findById(project._id));
  const [enriched] = await attachTaskStats([populated]);

  await recordActivity({
    actor: req.user._id,
    project: project._id,
    action: 'project_updated',
    description: `${req.user.name} updated project "${project.name}"`,
  });

  emitToProject(project._id, 'project:updated', enriched);
  emitToWorkspace('project:updated', enriched);

  res.json({
    success: true,
    message: 'Project updated successfully.',
    data: { project: enriched },
  });
});

const deleteProject = asyncHandler(async (req, res) => {
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new ApiError(404, 'Project not found.');
  }

  if (req.user.role !== 'admin' && project.owner.toString() !== req.user._id.toString()) {
    throw new ApiError(403, 'Only the project owner or an admin can delete this project.');
  }

  await Promise.all([
    Task.deleteMany({ project: project._id }),
    Comment.deleteMany({ project: project._id }),
    Activity.deleteMany({ project: project._id }),
    project.deleteOne(),
  ]);

  emitToWorkspace('project:deleted', { projectId: project._id.toString() });

  res.json({
    success: true,
    message: 'Project and its associated tasks were deleted.',
  });
});

const addProjectMember = asyncHandler(async (req, res) => {
  const { userId, email, role = 'member' } = req.body;
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new ApiError(404, 'Project not found.');
  }

  if (!canManageProject(project, req.user)) {
    throw new ApiError(403, 'You do not have permission to manage members.');
  }

  let user;
  if (userId) {
    user = await User.findById(userId);
  } else if (email) {
    user = await User.findOne({ email: email.toLowerCase().trim() });
  }

  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  const alreadyMember = project.members.some((m) => m.user.toString() === user._id.toString());
  if (alreadyMember) {
    throw new ApiError(409, `${user.name} is already a member of this project.`);
  }

  project.members.push({ user: user._id, role });
  await project.save();

  const populated = await populateProject(Project.findById(project._id));
  const [enriched] = await attachTaskStats([populated]);

  await recordActivity({
    actor: req.user._id,
    project: project._id,
    action: 'member_added',
    description: `${req.user.name} added ${user.name} to "${project.name}"`,
  });

  await createNotification({
    recipient: user._id,
    actor: req.user._id,
    type: 'project_member_added',
    title: 'Added to project',
    message: `${req.user.name} added you to "${project.name}".`,
    project: project._id,
  });

  emitToProject(project._id, 'project:updated', enriched);

  res.status(201).json({
    success: true,
    message: `${user.name} added to the project.`,
    data: { project: enriched },
  });
});

const removeProjectMember = asyncHandler(async (req, res) => {
  const { memberId } = req.params;
  const project = await Project.findById(req.params.id);
  if (!project) {
    throw new ApiError(404, 'Project not found.');
  }

  if (!canManageProject(project, req.user)) {
    throw new ApiError(403, 'You do not have permission to remove members.');
  }

  if (project.owner.toString() === memberId) {
    throw new ApiError(400, 'Cannot remove the project owner. Transfer ownership first.');
  }

  project.members = project.members.filter((m) => m.user.toString() !== memberId);
  await project.save();

  const populated = await populateProject(Project.findById(project._id));
  const [enriched] = await attachTaskStats([populated]);

  emitToProject(project._id, 'project:updated', enriched);

  res.json({
    success: true,
    message: 'Member removed from project.',
    data: { project: enriched },
  });
});

module.exports = {
  listProjects,
  getProjectById,
  createProject,
  updateProject,
  deleteProject,
  addProjectMember,
  removeProjectMember,
  isProjectMember,
};
