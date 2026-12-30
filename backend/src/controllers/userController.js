const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');

const listUsers = asyncHandler(async (req, res) => {
  const { search = '', role = '' } = req.query;
  const query = { isActive: true };

  if (role) {
    query.role = role;
  }

  if (search.trim()) {
    const regex = new RegExp(search.trim(), 'i');
    query.$or = [{ name: regex }, { email: regex }, { jobTitle: regex }, { department: regex }];
  }

  const users = await User.find(query).sort({ name: 1 });

  // Attach lightweight task/project counts for team profiles
  const userIds = users.map((u) => u._id);
  const [taskStats, projectCounts] = await Promise.all([
    Task.aggregate([
      { $match: { assignee: { $in: userIds } } },
      {
        $group: {
          _id: '$assignee',
          totalTasks: { $sum: 1 },
          completedTasks: {
            $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
          },
          activeTasks: {
            $sum: { $cond: [{ $ne: ['$status', 'completed'] }, 1, 0] },
          },
        },
      },
    ]),
    Project.aggregate([
      {
        $match: {
          $or: [{ owner: { $in: userIds } }, { 'members.user': { $in: userIds } }],
        },
      },
      { $project: { participants: { $setUnion: [['$owner'], '$members.user'] } } },
      { $unwind: '$participants' },
      { $match: { participants: { $in: userIds } } },
      { $group: { _id: '$participants', projectCount: { $sum: 1 } } },
    ]),
  ]);

  const taskMap = new Map(taskStats.map((s) => [s._id.toString(), s]));
  const projectMap = new Map(projectCounts.map((p) => [p._id.toString(), p.projectCount]));

  const data = users.map((user) => {
    const id = user._id.toString();
    const stats = taskMap.get(id) || { totalTasks: 0, completedTasks: 0, activeTasks: 0 };
    return {
      ...user.toJSON(),
      stats: {
        totalTasks: stats.totalTasks,
        completedTasks: stats.completedTasks,
        activeTasks: stats.activeTasks,
        projectCount: projectMap.get(id) || 0,
      },
    };
  });

  res.json({
    success: true,
    count: data.length,
    data: { users: data },
  });
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) {
    throw new ApiError(404, 'User not found.');
  }

  const [tasks, projects] = await Promise.all([
    Task.find({ assignee: user._id })
      .populate('project', 'name key color status')
      .sort({ dueDate: 1, createdAt: -1 })
      .limit(20),
    Project.find({
      $or: [{ owner: user._id }, { 'members.user': user._id }],
    }).select('name key color status priority deadline'),
  ]);

  res.json({
    success: true,
    data: {
      user,
      tasks,
      projects,
    },
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const allowedFields = [
    'name',
    'jobTitle',
    'department',
    'bio',
    'avatarColor',
    'avatarUrl',
    'themePreference',
    'notificationPreferences',
  ];

  const updates = {};
  for (const field of allowedFields) {
    if (req.body[field] !== undefined) {
      updates[field] = req.body[field];
    }
  }

  const user = await User.findByIdAndUpdate(req.user._id, updates, {
    new: true,
    runValidators: true,
  });

  res.json({
    success: true,
    message: 'Profile updated successfully.',
    data: { user },
  });
});

module.exports = {
  listUsers,
  getUserById,
  updateProfile,
};
