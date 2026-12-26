# WorkSphere

**Enterprise Project and Task Management System** — Built for ReadyNest Corp (Winter Internship 2026–27).

WorkSphere centralizes project, team, and task management in one role-based workspace with dedicated dashboards for **Admins**, **Managers**, and **Employees**.

---

## Live Demo

- **Frontend (Vercel)**: https://worksphere-ivory.vercel.app
- **Backend Health Check (Render)**: https://worksphere-api-pe4h.onrender.com/api/health

---

## Features

- **JWT Authentication & Role-Based Access Control (RBAC)**:
  - BCrypt password hashing and stateless JWT authentication enforced on both backend (`Spring Security`) and frontend (`ProtectedRoute`).
  - Automatic role-based redirection (`ADMIN` → `/admin`, `MANAGER` → `/manager`, `EMPLOYEE` → `/employee`).
  - Startup fails fast if `JWT_SECRET` is missing or shorter than 32 UTF-8 bytes.
  - Failed login rate limiting (5 failed attempts per email + IP within 15 minutes returns `429 Too Many Requests`).
  - Changing a user's password via `/api/auth/profile` requires their `currentPassword`.
- **Admin Dashboard**:
  - Workspace KPIs (Total Users, Teams, Projects).
  - Full User Management (create, edit, assign roles, activate/deactivate; admins cannot deactivate or demote themselves).
  - Team Management (create teams, assign managers, manage members).
  - Project & Report overview.
- **Manager Dashboard**:
  - Project and task KPIs (Projects, Open Tasks, Completed).
  - Interactive 3-column **Kanban Board** (`To Do`, `In Progress`, `Done`) with drag-and-drop and quick status updates.
  - Task creation, editing, priority setting, due dates, and active employee assignment.
- **Employee Dashboard**:
  - Personal KPIs (`My Tasks`, `Due Soon`, `Completed`).
  - Personal Kanban board for assigned tasks with status updates and completion timestamps.
  - Assigned projects view and profile management.
- **Responsive Design**:
  - Fixed sidebar on desktop, collapsible navigation drawer on mobile/tablet, and horizontally scrollable Kanban columns.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite, Tailwind CSS v4, React Router, Lucide React |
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
│       ├── controller/       # Auth, Users, Teams, Projects, Tasks, Dashboard, Health
│       ├── dto/              # Request/Response records with validation & PageResponse
│       ├── exception/        # GlobalExceptionHandler & custom exceptions
│       ├── model/            # JPA Entities (Role, User, Team, TeamMember, Project, Task)
│       ├── repository/       # Spring Data JPA Repositories
│       ├── security/         # JwtService, JwtAuthenticationFilter, LoginRateLimiter, SecurityConfig
│       └── service/          # Business logic & role/ownership enforcement
├── frontend/                 # React + Vite + Tailwind CSS application
│   └── src/
│       ├── api/              # Centralized API client (auto-logout on 401)
│       ├── components/       # AppLayout, ProtectedRoute, KanbanBoard, StatCard, Modal
│       ├── context/          # AuthContext
│       └── pages/            # Login, Admin, Manager, Employee, Teams, Projects, Reports, Profile
├── docs/                     # Planning document, ER diagram, wireframes, screenshots
└── .env.example              # Environment variable template
```

---

## Environment Variables

Copy `.env.example` and configure the following variables (never commit secrets):

### Backend
- `DB_URL` — JDBC connection string, e.g. `jdbc:postgresql://<neon-host>/<db>?sslmode=require`
- `DB_USERNAME` — Neon PostgreSQL username
- `DB_PASSWORD` — Neon PostgreSQL password
- `JWT_SECRET` — **Required.** Random secret key of at least 32 UTF-8 bytes used to sign JWTs. The backend will refuse to start if this is missing or too short.
- `JWT_EXPIRATION_MS` — Optional token expiration in milliseconds (default: `86400000`)
- `ADMIN_EMAIL` — Optional email for bootstrapping the initial admin user (only used when no admin exists in the database)
- `ADMIN_PASSWORD` — Optional password for bootstrapping the initial admin user (only used when no admin exists in the database)
- `ADMIN_NAME` — Optional display name for the bootstrapped admin (default: `Administrator`)
- `JPA_DDL_AUTO` — `update` for initial schema sync, `validate` for locked production
- `CORS_ALLOWED_ORIGINS` — Comma-separated frontend origins (e.g. `http://localhost:5173`)

### Frontend
- `VITE_API_BASE_URL` — Backend API base URL (e.g. `http://localhost:8080`)

---

## Running Locally

### 1. Backend (Spring Boot + Neon PostgreSQL)
Configure `backend/src/main/resources/application-local.properties` (git-ignored) or export `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, and `JWT_SECRET` (plus `ADMIN_EMAIL` and `ADMIN_PASSWORD` on a fresh database), then run:

```bash
cd backend
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```
The API starts on `http://localhost:8080`.

### 2. Backend Tests (H2 In-Memory)
Tests run against an isolated H2 in-memory database (`test` profile) and never touch your real database:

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

WorkSphere does **not** seed demo users, passwords, teams, projects, or tasks. On startup, `DataInitializer` ensures the `ADMIN`, `MANAGER`, and `EMPLOYEE` roles exist, and creates a single admin account from `ADMIN_EMAIL` and `ADMIN_PASSWORD` **only when no admin exists in the database**.

---

## REST API Overview

- `GET /api/health` — Service health check
- `POST /api/auth/login` — Authenticate and receive JWT + user profile (rate-limited on repeated failures)
- `GET /api/auth/me` — Current authenticated user
- `PUT /api/auth/profile` — Update own name or password (`currentPassword` required to change password)
- `GET /api/dashboard/summary` — Role-scoped KPIs and report metrics
- `GET /api/users`, `GET /api/users/assignees`, `POST /api/users`, `PUT /api/users/{id}`, `PATCH /api/users/{id}/status` — Admin user management
- `GET /api/teams`, `POST /api/teams`, `PUT /api/teams/{id}`, `GET /api/teams/{id}/members` — Team management
- `GET /api/projects` (optional `?page=0&size=20`), `GET /api/projects/{id}`, `POST /api/projects`, `PUT /api/projects/{id}`, `DELETE /api/projects/{id}` — Project management
- `GET /api/tasks` (optional `?projectId=&page=0&size=20`), `GET /api/tasks/{id}`, `POST /api/tasks`, `PUT /api/tasks/{id}`, `PATCH /api/tasks/{id}/status`, `DELETE /api/tasks/{id}` — Task & Kanban management

Without `page`/`size`, `GET /api/projects` and `GET /api/tasks` return a JSON array. When `page` or `size` is provided, they return a `PageResponse` object (`content`, `page`, `size`, `totalElements`, `totalPages`).

---

## Deployment (Free Tier)

1. **Database (Neon)**: Use your existing Neon PostgreSQL project and copy the JDBC credentials.
2. **Backend (Render)**: Create a **Web Service** pointing to `backend/` (Docker runtime using `backend/Dockerfile`), and set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `JPA_DDL_AUTO=update`, `CORS_ALLOWED_ORIGINS`, and (if bootstrapping a fresh DB) `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
3. **Frontend (Vercel)**: Import the repo with Root Directory set to `frontend`, and set `VITE_API_BASE_URL` to your deployed backend URL. `frontend/vercel.json` handles SPA routing.

---

## Documentation, Wireframes & Screenshots

### Planning & Schema
- [Project Planning Document](docs/planning-document.pdf)
- [ER Diagram](docs/er-diagram.png)

### Wireframes
- [Login Page](docs/wireframes/login.png)
- [Admin Dashboard](docs/wireframes/admin-dashboard.png)
- [Manager Dashboard](docs/wireframes/manager-dashboard.png)
- [Employee Dashboard](docs/wireframes/employee-dashboard.png)

### API Screenshots
- [GET /api/tasks](docs/screenshots/get-tasks.png)
- [POST /api/tasks](docs/screenshots/post-task.png)
- [POST /api/tasks (Invalid Input)](docs/screenshots/post-task-invalid.png)
