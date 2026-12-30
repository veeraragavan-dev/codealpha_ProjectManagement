const Notification = require('../models/Notification');
const Activity = require('../models/Activity');
const { emitToUser, emitToProject, emitToWorkspace } = require('../socket/socket');

async function createNotification({
  recipient,
  actor,
  type,
  title,
  message,
  project = null,
  task = null,
}) {
  if (!recipient || recipient.toString() === actor.toString()) {
    return null;
  }

  const notification = await Notification.create({
    recipient,
    actor,
    type,
    title,
    message,
    project,
    task,
  });

  const populated = await Notification.findById(notification._id)
    .populate('actor', 'name email avatarColor avatarUrl')
    .populate('project', 'name key color')
    .populate('task', 'title status priority');

  emitToUser(recipient, 'notification:new', populated);
  return populated;
}

async function notifyMany(recipients, payload) {
  const uniqueIds = [...new Set(recipients.map((id) => id?.toString()).filter(Boolean))];
  const results = [];
  for (const recipientId of uniqueIds) {
    const notif = await createNotification({ ...payload, recipient: recipientId });
    if (notif) results.push(notif);
  }
  return results;
}

async function recordActivity({ actor, project = null, task = null, action, description, metadata = {} }) {
  const activity = await Activity.create({
    actor,
    project,
    task,
    action,
    description,
    metadata,
  });

  const populated = await Activity.findById(activity._id)
    .populate('actor', 'name email avatarColor avatarUrl')
    .populate('project', 'name key color')
    .populate('task', 'title status priority');

  emitToWorkspace('activity:new', populated);
  if (project) {
    emitToProject(project, 'project:activity', populated);
  }

  return populated;
}

module.exports = {
  createNotification,
  notifyMany,
  recordActivity,
};
