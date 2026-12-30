const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const User = require('../models/User');
const Project = require('../models/Project');
const Task = require('../models/Task');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const Activity = require('../models/Activity');

function daysFromNow(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date;
}

async function seed() {
  await connectDB();

  console.log('Clearing existing TaskFlow development data...');
  await Promise.all([
    User.deleteMany({}),
    Project.deleteMany({}),
    Task.deleteMany({}),
    Comment.deleteMany({}),
    Notification.deleteMany({}),
    Activity.deleteMany({}),
  ]);

  console.log('Creating team members...');
  const users = await User.create([
    {
      name: 'Arjun Kumar',
      email: 'arjun@taskflow.app',
      password: 'Password123!',
      role: 'admin',
      jobTitle: 'Engineering Manager',
      department: 'Engineering',
      bio: 'Leading platform architecture and agile delivery across product squads.',
      avatarColor: '#6366f1',
    },
    {
      name: 'Priya Nair',
      email: 'priya@taskflow.app',
      password: 'Password123!',
      role: 'manager',
      jobTitle: 'Product Designer',
      department: 'Design',
      bio: 'Designing intuitive workflows, design systems, and responsive SaaS interfaces.',
      avatarColor: '#ec4899',
    },
    {
      name: 'Karthik Raj',
      email: 'karthik@taskflow.app',
      password: 'Password123!',
      role: 'member',
      jobTitle: 'Full-Stack Developer',
      department: 'Engineering',
      bio: 'Focused on React, TypeScript, Node.js APIs, and real-time systems.',
      avatarColor: '#10b981',
    },
    {
      name: 'Meera Iyer',
      email: 'meera@taskflow.app',
      password: 'Password123!',
      role: 'member',
      jobTitle: 'QA & Automation Engineer',
      department: 'Quality Assurance',
      bio: 'Ensuring reliability with end-to-end tests and release verification.',
      avatarColor: '#f59e0b',
    },
    {
      name: 'Vikram Dev',
      email: 'vikram@taskflow.app',
      password: 'Password123!',
      role: 'member',
      jobTitle: 'Backend Developer',
      department: 'Platform',
      bio: 'Database optimization, API security, and cloud infrastructure.',
      avatarColor: '#06b6d4',
    },
  ]);

  const [arjun, priya, karthik, meera, vikram] = users;

  console.log('Creating projects...');
  const projects = await Project.create([
    {
      name: 'TaskFlow Web Platform v2',
      key: 'TFW',
      description:
        'Next-generation SaaS workspace featuring real-time Kanban collaboration, executive analytics, and streamlined task workflows.',
      status: 'active',
      priority: 'high',
      color: '#6366f1',
      owner: arjun._id,
      members: [
        { user: arjun._id, role: 'owner' },
        { user: priya._id, role: 'manager' },
        { user: karthik._id, role: 'member' },
        { user: meera._id, role: 'member' },
        { user: vikram._id, role: 'member' },
      ],
      startDate: daysFromNow(-21),
      deadline: daysFromNow(18),
      tags: ['React', 'TypeScript', 'SaaS'],
    },
    {
      name: 'Mobile App Redesign',
      key: 'MOB',
      description:
        'Redesigning iOS and Android experience with unified design tokens, offline sync, and push notification flows.',
      status: 'active',
      priority: 'medium',
      color: '#ec4899',
      owner: priya._id,
      members: [
        { user: priya._id, role: 'owner' },
        { user: arjun._id, role: 'manager' },
        { user: karthik._id, role: 'member' },
      ],
      startDate: daysFromNow(-14),
      deadline: daysFromNow(28),
      tags: ['UI/UX', 'Mobile', 'Design System'],
    },
    {
      name: 'API Security & Performance',
      key: 'SEC',
      description:
        'Hardening JWT rotation, rate limiting, MongoDB query indexing, and comprehensive load testing before Q1 launch.',
      status: 'planning',
      priority: 'urgent',
      color: '#10b981',
      owner: vikram._id,
      members: [
        { user: vikram._id, role: 'owner' },
        { user: arjun._id, role: 'manager' },
        { user: meera._id, role: 'member' },
      ],
      startDate: daysFromNow(-7),
      deadline: daysFromNow(10),
      tags: ['Security', 'Node.js', 'MongoDB'],
    },
  ]);

  const [tfw, mob, sec] = projects;

  console.log('Creating tasks...');
  const tasks = await Task.create([
    {
      title: 'Finalize dark and light theme tokens',
      description: 'Define semantic surface, border, and contrast-compliant typography tokens in Tailwind.',
      project: tfw._id,
      assignee: priya._id,
      createdBy: arjun._id,
      priority: 'high',
      status: 'completed',
      order: 0,
      startDate: daysFromNow(-18),
      dueDate: daysFromNow(-5),
      labels: ['Design', 'Frontend'],
      estimatedHours: 8,
    },
    {
      title: 'Implement real-time Socket.io board sync',
      description: 'Broadcast task creation, drag-and-drop moves, and comment updates to active project rooms.',
      project: tfw._id,
      assignee: karthik._id,
      createdBy: arjun._id,
      priority: 'urgent',
      status: 'in_progress',
      order: 0,
      startDate: daysFromNow(-4),
      dueDate: daysFromNow(3),
      labels: ['Socket.io', 'Backend'],
      estimatedHours: 14,
    },
    {
      title: 'Build analytics charts with Recharts',
      description: 'Create responsive task status donut, priority bar chart, and team workload visualization.',
      project: tfw._id,
      assignee: karthik._id,
      createdBy: priya._id,
      priority: 'medium',
      status: 'review',
      order: 0,
      startDate: daysFromNow(-6),
      dueDate: daysFromNow(2),
      labels: ['Charts', 'Frontend'],
      estimatedHours: 10,
    },
    {
      title: 'Write automated API regression suite',
      description: 'Cover auth flows, project permissions, task assignment, and comment creation endpoints.',
      project: tfw._id,
      assignee: meera._id,
      createdBy: arjun._id,
      priority: 'high',
      status: 'todo',
      order: 0,
      startDate: daysFromNow(0),
      dueDate: daysFromNow(7),
      labels: ['Testing', 'QA'],
      estimatedHours: 12,
    },
    {
      title: 'Audit overdue deadline reminder logic',
      description: 'Fix timezone boundary handling so overdue tasks match user local day accurately.',
      project: tfw._id,
      assignee: vikram._id,
      createdBy: arjun._id,
      priority: 'high',
      status: 'in_progress',
      order: 1,
      startDate: daysFromNow(-3),
      dueDate: daysFromNow(-1),
      labels: ['Bug', 'Backend'],
      estimatedHours: 5,
    },
    {
      title: 'Prototype mobile task drawer',
      description: 'Interactive Figma prototype for swipe actions, comments, and quick status updates.',
      project: mob._id,
      assignee: priya._id,
      createdBy: priya._id,
      priority: 'medium',
      status: 'completed',
      order: 0,
      startDate: daysFromNow(-10),
      dueDate: daysFromNow(-2),
      labels: ['Figma', 'Mobile'],
      estimatedHours: 9,
    },
    {
      title: 'Add offline cache specification',
      description: 'Document conflict resolution strategy for task updates made while offline.',
      project: mob._id,
      assignee: karthik._id,
      createdBy: priya._id,
      priority: 'low',
      status: 'todo',
      order: 0,
      startDate: daysFromNow(2),
      dueDate: daysFromNow(12),
      labels: ['Architecture'],
      estimatedHours: 6,
    },
    {
      title: 'Review MongoDB compound indexes',
      description: 'Optimize project-status-order queries on Kanban board endpoints under high concurrency.',
      project: sec._id,
      assignee: vikram._id,
      createdBy: arjun._id,
      priority: 'urgent',
      status: 'review',
      order: 0,
      startDate: daysFromNow(-5),
      dueDate: daysFromNow(1),
      labels: ['Database', 'Performance'],
      estimatedHours: 8,
    },
    {
      title: 'Penetration test JWT auth endpoints',
      description: 'Verify rate limits, invalid token rejection, and RBAC enforcement on private projects.',
      project: sec._id,
      assignee: meera._id,
      createdBy: vikram._id,
      priority: 'urgent',
      status: 'todo',
      order: 0,
      startDate: daysFromNow(-1),
      dueDate: daysFromNow(-2),
      labels: ['Security', 'QA'],
      estimatedHours: 10,
    },
  ]);

  console.log('Creating comments...');
  await Comment.create([
    {
      task: tasks[1]._id,
      project: tfw._id,
      author: arjun._id,
      content: 'Make sure socket rooms are scoped per project so users only receive events for projects they belong to.',
    },
    {
      task: tasks[1]._id,
      project: tfw._id,
      author: karthik._id,
      content: 'Done! JWT middleware validates every handshake and joins project rooms explicitly on board open.',
    },
    {
      task: tasks[2]._id,
      project: tfw._id,
      author: priya._id,
      content: 'Charts look crisp in dark mode — let us double-check tooltip contrast in light theme as well.',
    },
    {
      task: tasks[7]._id,
      project: sec._id,
      author: vikram._id,
      content: 'Compound index on { project: 1, status: 1, order: 1 } cut query time by ~65% on local benchmarks.',
    },
  ]);

  console.log('Creating notifications and activity history...');
  await Notification.create([
    {
      recipient: arjun._id,
      actor: karthik._id,
      type: 'task_comment',
      title: 'New comment on task',
      message: 'Karthik Raj commented on "Implement real-time Socket.io board sync".',
      project: tfw._id,
      task: tasks[1]._id,
      read: false,
    },
    {
      recipient: arjun._id,
      actor: vikram._id,
      type: 'task_status_updated',
      title: 'Task moved to Review',
      message: 'Vikram Dev moved "Review MongoDB compound indexes" to Review.',
      project: sec._id,
      task: tasks[7]._id,
      read: false,
    },
    {
      recipient: karthik._id,
      actor: arjun._id,
      type: 'task_assigned',
      title: 'New task assigned',
      message: 'Arjun Kumar assigned you "Implement real-time Socket.io board sync".',
      project: tfw._id,
      task: tasks[1]._id,
      read: true,
    },
  ]);

  await Activity.create([
    {
      actor: arjun._id,
      project: tfw._id,
      action: 'project_created',
      description: 'Arjun Kumar created project "TaskFlow Web Platform v2"',
    },
    {
      actor: priya._id,
      project: tfw._id,
      task: tasks[0]._id,
      action: 'task_moved',
      description: 'Priya Nair moved "Finalize dark and light theme tokens" to Completed',
    },
    {
      actor: karthik._id,
      project: tfw._id,
      task: tasks[1]._id,
      action: 'comment_added',
      description: 'Karthik Raj commented on "Implement real-time Socket.io board sync"',
    },
    {
      actor: vikram._id,
      project: sec._id,
      task: tasks[7]._id,
      action: 'task_moved',
      description: 'Vikram Dev moved "Review MongoDB compound indexes" to Review',
    },
  ]);

  console.log('\nSeed completed successfully!');
  console.log('Demo credentials (development only):');
  console.log('  Admin:   arjun@taskflow.app / Password123!');
  console.log('  Manager: priya@taskflow.app / Password123!');
  console.log('  Member:  karthik@taskflow.app / Password123!');

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
