const Notification = require('../models/Notification');
const ApiError = require('../utils/apiError');
const asyncHandler = require('../utils/asyncHandler');

const listNotifications = asyncHandler(async (req, res) => {
  const { unreadOnly, limit = 50 } = req.query;
  const query = { recipient: req.user._id };
  if (unreadOnly === 'true') {
    query.read = false;
  }

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(query)
      .populate('actor', 'name email avatarColor avatarUrl')
      .populate('project', 'name key color')
      .populate('task', 'title status priority')
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 50, 100)),
    Notification.countDocuments({ recipient: req.user._id, read: false }),
  ]);

  res.json({
    success: true,
    unreadCount,
    data: { notifications },
  });
});

const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, recipient: req.user._id },
    { read: true, readAt: new Date() },
    { new: true }
  );

  if (!notification) {
    throw new ApiError(404, 'Notification not found.');
  }

  const unreadCount = await Notification.countDocuments({ recipient: req.user._id, read: false });

  res.json({
    success: true,
    unreadCount,
    data: { notification },
  });
});

const markAllAsRead = asyncHandler(async (req, res) => {
  await Notification.updateMany(
    { recipient: req.user._id, read: false },
    { read: true, readAt: new Date() }
  );

  res.json({
    success: true,
    unreadCount: 0,
    message: 'All notifications marked as read.',
  });
});

const deleteNotification = asyncHandler(async (req, res) => {
  const deleted = await Notification.findOneAndDelete({
    _id: req.params.id,
    recipient: req.user._id,
  });

  if (!deleted) {
    throw new ApiError(404, 'Notification not found.');
  }

  const unreadCount = await Notification.countDocuments({ recipient: req.user._id, read: false });

  res.json({
    success: true,
    unreadCount,
    message: 'Notification deleted.',
  });
});

module.exports = {
  listNotifications,
  markAsRead,
  markAllAsRead,
  deleteNotification,
};
