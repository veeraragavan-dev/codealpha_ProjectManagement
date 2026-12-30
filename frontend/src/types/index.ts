export type UserRole = 'admin' | 'manager' | 'member';
export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed' | 'archived';
export type TaskStatus = 'todo' | 'in_progress' | 'review' | 'completed';
export type Priority = 'low' | 'medium' | 'high' | 'urgent';

export interface NotificationPreferences {
  taskAssigned: boolean;
  comments: boolean;
  statusUpdates: boolean;
  projectActivity: boolean;
  emailDigest: boolean;
}

export interface User {
  _id: string;
  name: string;
  email: string;
  role: UserRole;
  jobTitle?: string;
  department?: string;
  bio?: string;
  avatarColor?: string;
  avatarUrl?: string;
  themePreference?: 'light' | 'dark' | 'system';
  notificationPreferences?: NotificationPreferences;
  createdAt?: string;
  stats?: {
    totalTasks: number;
    completedTasks: number;
    activeTasks: number;
    projectCount: number;
  };
}

export interface ProjectMember {
  user: User;
  role: 'owner' | 'manager' | 'member' | 'viewer';
  addedAt: string;
}

export interface ProjectTaskStats {
  total: number;
  todo: number;
  in_progress: number;
  review: number;
  completed: number;
  overdue: number;
  progress: number;
}

export interface Project {
  _id: string;
  name: string;
  key: string;
  description: string;
  status: ProjectStatus;
  priority: Priority;
  color: string;
  owner: User;
  members: ProjectMember[];
  startDate?: string;
  deadline?: string | null;
  tags: string[];
  createdAt: string;
  updatedAt: string;
  taskStats?: ProjectTaskStats;
}

export interface Task {
  _id: string;
  title: string;
  description: string;
  project: Pick<Project, '_id' | 'name' | 'key' | 'color' | 'status'> | string;
  assignee: User | null;
  createdBy: User | null;
  priority: Priority;
  status: TaskStatus;
  order: number;
  startDate?: string | null;
  dueDate?: string | null;
  labels: string[];
  estimatedHours?: number;
  completedAt?: string | null;
  commentCount?: number;
  createdAt: string;
  updatedAt: string;
}

export interface Comment {
  _id: string;
  task: string;
  project: string;
  author: User;
  content: string;
  edited?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Notification {
  _id: string;
  recipient: string;
  actor: User;
  type:
    | 'task_assigned'
    | 'task_comment'
    | 'task_status_updated'
    | 'task_created'
    | 'project_created'
    | 'project_member_added'
    | 'project_updated';
  title: string;
  message: string;
  project?: Pick<Project, '_id' | 'name' | 'key' | 'color'> | null;
  task?: Pick<Task, '_id' | 'title' | 'status' | 'priority'> | null;
  read: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface Activity {
  _id: string;
  actor: User;
  project?: Pick<Project, '_id' | 'name' | 'key' | 'color'> | null;
  task?: Pick<Task, '_id' | 'title' | 'status' | 'priority'> | null;
  action: string;
  description: string;
  createdAt: string;
}

export interface DashboardData {
  summary: {
    totalProjects: number;
    totalTasks: number;
    completedTasks: number;
    pendingTasks: number;
    overdueTasks: number;
    inProgressTasks: number;
    reviewTasks: number;
    todoTasks: number;
    completionRate: number;
    teamCount: number;
  };
  statusBreakdown: Array<{ name: string; key: string; value: number; color: string }>;
  priorityBreakdown: Array<{ name: string; key: string; value: number; color: string }>;
  projectProgress: Array<{
    _id: string;
    name: string;
    key: string;
    color: string;
    status: ProjectStatus;
    deadline: string | null;
    totalTasks: number;
    completedTasks: number;
    progress: number;
  }>;
  workload: Array<{
    name: string;
    avatarColor: string;
    todo: number;
    in_progress: number;
    review: number;
    completed: number;
    total: number;
  }>;
  upcomingDeadlines: Task[];
  overdueList: Task[];
  recentActivities: Activity[];
}
