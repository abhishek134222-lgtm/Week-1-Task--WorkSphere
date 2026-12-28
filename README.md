# WorkSphere

**Enterprise Project and Task Management System** — Built for ReadyNest Corp (Winter Internship 2026–27).

WorkSphere centralizes user, team, project, and task management in a role-based workspace with dedicated dashboards for **Admins**, **Managers**, and **Employees**.

---

## Live Demo

- **Frontend (Vercel)**: https://worksphere-ivory.vercel.app
- **Backend Health Check (Render)**: https://worksphere-api-pe4h.onrender.com/api/health

---

## Features by Role

### Admin
- **Dashboard & Reports**: Workspace KPIs (Total Users, Teams, Projects), status/priority distribution charts, and CSV report export (formula-injection safe).
- **User Management**: Searchable, filterable user directory; create, edit, activate/deactivate, and safely delete users.
- **Teams & Projects**: Full visibility and management across all teams and projects, plus **Profile** settings.

### Manager
- **Dashboard & Team Workload**: Project, open, and completed task KPIs, overdue & due-this-week insights, and per-member open/overdue workload tracking.
- **Kanban & Task Management**: 3-column Kanban board (`To Do`, `In Progress`, `Done`) with search, priority/project/assignee filters, sorting, and assignee workload indicators (`GREEN`, `YELLOW`, `RED` across all projects).
- **Project Story & Meeting Mode**: Copyable project progress summaries and full-screen member-by-member Meeting Mode (arrow keys + `Escape`).
- **Task History & Kudos**: Paginated archive of completed tasks with search/filters, `On time` / `Late` badges, CSV export, weekly summary copy, and sending Kudos on completed tasks.

### Employee
- **Dashboard & Next Task**: Personal KPIs (`My Tasks`, `Due Soon`, `Completed`), a **Next Task** recommendation (prioritized by overdue, nearest due date, then priority), and received **Kudos**.
- **Personal Kanban & History**: Drag-and-drop / dropdown status updates, reopening own completed tasks from **Task History**, assigned **Projects** view, and **Profile** management.

### Shared Experience
- **Dark Mode & Responsive Design**: Persisted light/dark theme toggle, desktop sidebar / mobile drawer, `>= 44px` touch targets, and no horizontal page overflow from `320px` to `1440px`.
- **Startup Splash & Feedback**: Health-check splash screen (`GET /api/health`), skeleton loaders, empty/error states with Retry, and toast notifications.

---

## Business Rules

- **Task Status Ownership**: Only the assigned user can change a task's status, and only if they are a member or manager of the project's team (`403` otherwise). Unassigned tasks cannot change status; new tasks start as `TODO`.
- **Completed (`DONE`) Tasks**: Cannot be reassigned or unassigned (`400`), cannot have their due date changed (`400`), and cannot be deleted directly (`409`). The assignee must reopen the task first.
- **Due Dates**: Creating a task or project with a due date before today (`Asia/Kolkata`) returns `400`. Changing a due date to a past date on edit returns `400`, while overdue items remain editable if their due date is unchanged.
- **Team & Role Rules**:
  - Only active `MANAGER` users can be newly set as team managers (`400` otherwise).
  - Only active `EMPLOYEE` users can be newly added as team members (`400` otherwise).
  - Changing a team manager's role away from `MANAGER`, or promoting a team member to `MANAGER` or `ADMIN` while still in a team, returns `409`.
  - Removing a member or moving a project to another team is blocked (`409`) if they have unfinished tasks in that team's projects.
  - Existing legacy teams remain loadable and editable so invalid users can be removed or replaced.
- **Safe User Deletion**: `ADMIN` only, requires admin `currentPassword` (rate-limited on failures), blocks deleting self, the last active admin, or users with teams, assigned tasks, or kudos (`409`).
- **Authentication & Passwords**: Minimum 8 characters for new/changed passwords, BCrypt hashing, `currentPassword` required on profile password change, existing JWTs invalidated on password change, and login rate limiting (5 failures per email + IP in 15 minutes returns `429`).

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite 6, Tailwind CSS v4, React Router 7, Lucide React |
| **Backend** | Java 25, Spring Boot 4.2, Spring Web, Spring Data JPA, Spring Security, JWT (`jjwt`) |
| **Database** | Neon PostgreSQL (Cloud), Hibernate; H2 in-memory for tests |
| **Deployment** | Vercel (Frontend), Render (Backend), Neon (Database) |

---

## Project Structure

```text
WorkSphere/
├── backend/                  # Spring Boot REST API + Dockerfile
│   └── src/main/java/com/worksphere/
│       ├── config/           # DataInitializer (roles & env-based admin bootstrap)
│       ├── controller/       # Auth, Dashboard, Health, Kudos, Project, Task, Team, User
│       ├── dto/              # Request/Response records & PageResponse
│       ├── exception/        # GlobalExceptionHandler & custom exceptions
│       ├── model/            # Role, User, Team, TeamMember, Project, Task, Kudos
│       ├── repository/       # Spring Data JPA Repositories
│       ├── security/         # JwtService, JwtAuthenticationFilter, LoginRateLimiter, SecurityConfig
│       └── service/          # Business logic & role/ownership enforcement
├── frontend/                 # React + Vite + Tailwind CSS application
│   └── src/
│       ├── api/              # Centralized API client (auto-logout on 401)
│       ├── components/       # AppLayout, KanbanBoard, MeetingMode, StartupSplash, Logo, ui/
│       ├── context/          # AuthContext, ThemeContext, ToastContext
│       └── pages/            # Login, Admin, Manager, Employee, Projects, Teams, History, Reports, Profile
├── docs/                     # Planning doc, ER diagram, kudos-schema.sql, wireframes, screenshots
└── .env.example              # Environment variable template
```

---

## Environment Variables

Copy [.env.example](.env.example) and configure the following variables (never commit secrets):

### Backend
- `DB_URL` — JDBC connection string, e.g. `jdbc:postgresql://<neon-host>/<db>?sslmode=require`
- `DB_USERNAME` — Neon PostgreSQL username
- `DB_PASSWORD` — Neon PostgreSQL password
- `JWT_SECRET` — **Required.** Random secret key of at least 32 UTF-8 bytes used to sign JWTs. The backend fails at startup if missing or shorter.
- `JWT_EXPIRATION_MS` — Optional token expiration in milliseconds (default: `86400000`)
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` — Optional bootstrap credentials used only when no admin exists in the database
- `JPA_DDL_AUTO` — `update` for initial schema sync, `validate` for locked production
- `CORS_ALLOWED_ORIGINS` — Comma-separated frontend origins (e.g. `http://localhost:5173`)

### Frontend
- `VITE_API_BASE_URL` — Backend API base URL (e.g. `http://localhost:8080`)

---

## Running Locally

### 1. Backend (Spring Boot + Neon PostgreSQL)
Configure `backend/src/main/resources/application-local.properties` (git-ignored) or export `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, and `JWT_SECRET`, then run:

```bash
cd backend
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```
The API starts on `http://localhost:8080`.

### 2. Backend Tests (H2 In-Memory)
Tests run against an isolated H2 in-memory database (`test` profile):

```bash
cd backend
./mvnw test
```

### 3. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
The app starts on `http://localhost:5173`.

---

## Initial Admin Bootstrap

WorkSphere does **not** seed demo users, passwords, teams, projects, or tasks. On startup, `DataInitializer` ensures `ADMIN`, `MANAGER`, and `EMPLOYEE` roles exist and creates one admin account from `ADMIN_EMAIL` and `ADMIN_PASSWORD` **only when no admin exists in the database**.

---

## REST API Overview

- `GET /api/health` — Service health check
- `POST /api/auth/login`, `GET /api/auth/me`, `PUT /api/auth/profile` — Authentication & profile management
- `GET /api/dashboard/summary` — Role-scoped KPIs and report metrics
- `GET /api/users`, `GET /api/users/assignees`, `GET /api/users/workload`, `POST /api/users`, `PUT /api/users/{id}`, `PATCH /api/users/{id}/status`, `DELETE /api/users/{id}` — User management & workload counts
- `GET /api/teams`, `POST /api/teams`, `PUT /api/teams/{id}`, `GET /api/teams/{id}/members`, `POST /api/teams/{id}/members/{userId}`, `DELETE /api/teams/{id}/members/{userId}` — Team & member management
- `GET /api/projects` (optional `?page=0&size=20`), `GET /api/projects/{id}`, `POST /api/projects`, `PUT /api/projects/{id}`, `DELETE /api/projects/{id}` — Project management
- `GET /api/tasks` (optional `?projectId=&page=0&size=20`), `GET /api/tasks/history`, `GET /api/tasks/{id}`, `POST /api/tasks`, `PUT /api/tasks/{id}`, `PATCH /api/tasks/{id}/status`, `DELETE /api/tasks/{id}` — Task, Kanban & history management
- `POST /api/kudos`, `GET /api/kudos/received`, `GET /api/kudos/sent` — Kudos for completed tasks

---

## Deployment (Free Tier)

1. **Database (Neon)**: Create a Neon PostgreSQL database and apply [docs/kudos-schema.sql](docs/kudos-schema.sql) if managing schema manually (`validate` mode).
2. **Backend (Render)**: Deploy `backend/` using Docker (`backend/Dockerfile`) with `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `JPA_DDL_AUTO`, `CORS_ALLOWED_ORIGINS`, and optional `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
3. **Frontend (Vercel)**: Deploy `frontend/` with `VITE_API_BASE_URL` pointing to the Render backend (`frontend/vercel.json` handles SPA rewrites and security headers).

---

## Documentation, Wireframes & Screenshots

### Planning & Schema
- [Project Planning Document](docs/planning-document.pdf)
- [ER Diagram](docs/er-diagram.png)
- [Kudos Table SQL](docs/kudos-schema.sql)

### Wireframes
- [Login Page](docs/wireframes/login.png)
- [Admin Dashboard](docs/wireframes/admin-dashboard.png)
- [Manager Dashboard](docs/wireframes/manager-dashboard.png)
- [Employee Dashboard](docs/wireframes/employee-dashboard.png)

### API Screenshots
- [GET /api/tasks](docs/screenshots/get-tasks.png)
- [POST /api/tasks](docs/screenshots/post-task.png)
- [POST /api/tasks (Invalid Input)](docs/screenshots/post-task-invalid.png)
