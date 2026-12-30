# TaskFlow — Full-Stack Project Management Tool

TaskFlow is a modern, full-stack project management web application inspired by Trello and Asana. Built with **React + TypeScript + Tailwind CSS** on the frontend and **Node.js + Express + MongoDB (Mongoose) + Socket.io** on the backend, it supports real-time Kanban boards, team collaboration, task comments, notifications, and analytics dashboards.

---

## Key Features

- **Authentication & Security**
  - User registration, login, logout, and forgot-password flow
  - JWT authentication with `bcryptjs` password hashing
  - Protected frontend routes and Express auth middleware
  - Rate limiting, Helmet headers, CORS, and `express-validator` input validation
- **Dashboard & Analytics**
  - KPI summary cards: total projects, total tasks, completed, pending, and overdue tasks
  - Interactive **Recharts** visualizations: task status distribution, priority breakdown, team workload (stacked bar), and project completion progress
  - Upcoming deadlines and live activity feed
- **Project Management**
  - Full project CRUD (create, edit, delete) with accent colors, keys, deadlines, and tags
  - Assign project owners and add/remove team members
  - Search, status filter, and priority filter
- **Task Management**
  - Full task CRUD with title, description, assignee, priority (`low`, `medium`, `high`, `urgent`), status (`todo`, `in_progress`, `review`, `completed`), start/due dates, estimated hours, and labels
  - Dedicated **My Tasks** table view with inline status switching
- **Interactive Kanban Board**
  - Drag-and-drop cards across **To Do**, **In Progress**, **Review**, and **Completed**
  - Automatic backend status updates with optimistic UI
  - Real-time board synchronization across connected clients via **Socket.io**
  - Priority badges, due dates, overdue indicators, comment counts, and assignee avatars
- **Collaboration & Real-Time Notifications**
  - Task comments and discussions with author info and relative timestamps
  - Real-time Socket.io notifications for task assignments, comments, and status updates
  - Notification dropdown panel + dedicated Notifications page with read/unread state
- **Additional Pages**
  - Team Members directory with workload metrics
  - Monthly Calendar view of task deadlines
  - Reports & Analytics page
  - User Profile & Settings (dark/light themes, notification preferences, change password)

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite, Tailwind CSS, React Router, Lucide React, Recharts, Axios, Socket.io Client |
| **Backend** | Node.js, Express, MongoDB, Mongoose, JWT, bcryptjs, Socket.io, express-validator, Helmet, Morgan, express-rate-limit |

---

## Folder Structure

```text
Task-3-ProjectManagement/
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── assets/
│   │   ├── components/     # Avatar, EmptyState, Modal, ProjectModal, ProtectedRoute, TaskModal
│   │   ├── context/        # AuthContext, NotificationContext, ThemeContext, ToastContext
│   │   ├── hooks/          # useDebounce
│   │   ├── layouts/        # MainLayout (sidebar, topbar, notification dropdown)
│   │   ├── pages/          # Dashboard, Projects, ProjectDetails, MyTasks, KanbanBoard,
│   │   │                   # Team, Calendar, Reports, Notifications, Profile, Settings, Auth
│   │   ├── services/       # Axios API client & Socket.io client
│   │   ├── types/          # Shared TypeScript interfaces
│   │   ├── utils/          # Formatting helpers & badge configs
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── .env.example
│   ├── package.json
│   └── vercel.json
├── backend/
│   ├── src/
│   │   ├── config/         # db.js, env.js
│   │   ├── controllers/    # auth, user, project, task, comment, notification, dashboard
│   │   ├── middleware/     # auth.js, errorHandler.js, validate.js
│   │   ├── models/         # User, Project, Task, Comment, Notification, Activity
│   │   ├── routes/         # Express route modules
│   │   ├── services/       # notificationService.js
│   │   ├── socket/         # socket.js (JWT-authenticated Socket.io rooms)
│   │   ├── utils/          # apiError.js, asyncHandler.js, jwt.js, seed.js
│   │   ├── app.js
│   │   └── server.js
│   ├── .env.example
│   └── package.json
├── .gitignore
└── README.md
```

---

## Local Setup

### Prerequisites
- **Node.js** v18+
- **MongoDB** (local instance or MongoDB Atlas URI)

### 1. Backend Setup
```bash
cd backend
npm install
cp .env.example .env
# Update MONGODB_URI and JWT_SECRET in .env
npm run dev
```

*(Optional — development seed data)*:
```bash
npm run seed
```
This creates demo accounts for local testing:
- **Admin:** `arjun@taskflow.app` / `Password123!`
- **Manager:** `priya@taskflow.app` / `Password123!`
- **Member:** `karthik@taskflow.app` / `Password123!`

### 2. Frontend Setup
```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Environment Variables

### `backend/.env`
```env
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/taskflow
JWT_SECRET=your_super_secret_jwt_key_change_in_production
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

### `frontend/.env`
```env
VITE_API_URL=http://localhost:5000/api
VITE_SOCKET_URL=http://localhost:5000
```

---

## API Overview

| Group | Endpoints |
| --- | --- |
| **Auth** | `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/forgot-password`, `GET /api/auth/me`, `PUT /api/auth/change-password`, `POST /api/auth/logout` |
| **Users** | `GET /api/users`, `GET /api/users/:id`, `PUT /api/users/me` |
| **Projects** | `GET /api/projects`, `POST /api/projects`, `GET /api/projects/:id`, `PUT /api/projects/:id`, `DELETE /api/projects/:id`, `POST /api/projects/:id/members`, `DELETE /api/projects/:id/members/:memberId` |
| **Tasks** | `GET /api/tasks`, `POST /api/tasks`, `GET /api/tasks/:id`, `PUT /api/tasks/:id`, `PATCH /api/tasks/:id/move`, `DELETE /api/tasks/:id` |
| **Comments** | `GET /api/tasks/:taskId/comments`, `POST /api/tasks/:taskId/comments`, `DELETE /api/comments/:id` |
| **Notifications** | `GET /api/notifications`, `PATCH /api/notifications/read-all`, `PATCH /api/notifications/:id/read`, `DELETE /api/notifications/:id` |
| **Dashboard** | `GET /api/dashboard/stats` |
| **Health** | `GET /api/health` |

---

## Deployment Notes

- **Backend** (Render / Railway / Fly.io):
  - Set `NODE_ENV=production`, `MONGODB_URI`, a strong `JWT_SECRET`, and `CLIENT_URL` pointing to your deployed frontend URL.
  - Start command: `npm start`
- **Frontend** (Vercel / Netlify):
  - Set `VITE_API_URL` and `VITE_SOCKET_URL` to your deployed backend URL.
  - Build command: `npm run build` · Output directory: `dist`
  - SPA rewrites are preconfigured in `frontend/vercel.json`.
