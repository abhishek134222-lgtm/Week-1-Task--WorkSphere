# WorkSphere

**Enterprise Project and Task Management System** — Built for ReadyNest Corp (Winter Internship 2026–27).

WorkSphere centralizes project, team, and task management in one role-based workspace with dedicated dashboards for **Admins**, **Managers**, and **Employees**.

---

## Features

- **JWT Authentication & Role-Based Access Control (RBAC)**:
  - BCrypt password hashing and stateless JWT authentication enforced on both backend (`Spring Security`) and frontend (`ProtectedRoute`).
  - Automatic role-based redirection (`ADMIN` → `/admin`, `MANAGER` → `/manager`, `EMPLOYEE` → `/employee`).
- **Admin Dashboard**:
  - Workspace KPIs (Total Users, Teams, Projects).
  - Full User Management (create, edit, assign roles, activate/deactivate).
  - Team Management (create teams, assign managers, manage members).
  - Project & Report overview.
- **Manager Dashboard**:
  - Project and task KPIs (Projects, Open Tasks, Completed).
  - Interactive 3-column **Kanban Board** (`To Do`, `In Progress`, `Done`) with drag-and-drop and quick status updates.
  - Task creation, editing, priority setting, due dates, and employee assignment.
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
| **Database** | Neon PostgreSQL (Cloud), Hibernate |
| **Deployment** | Vercel (Frontend), Render (Backend), Neon (Database) |

---

## Project Structure

```text
WorkSphere/
├── backend/                  # Spring Boot REST API + Dockerfile
│   └── src/main/java/com/worksphere/
│       ├── config/           # DataInitializer (roles & initial seed data)
│       ├── controller/       # Auth, Users, Teams, Projects, Tasks, Dashboard, Health
│       ├── dto/              # Request/Response records with validation
│       ├── exception/        # GlobalExceptionHandler
│       ├── model/            # JPA Entities (Role, User, Team, TeamMember, Project, Task)
│       ├── repository/       # Spring Data JPA Repositories
│       ├── security/         # JwtService, JwtAuthenticationFilter, SecurityConfig
│       └── service/          # Business logic & role/ownership enforcement
├── frontend/                 # React + Vite + Tailwind CSS application
│   └── src/
│       ├── api/              # Centralized API client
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
- `JWT_SECRET` — Secret key (32+ characters) for signing JWTs
- `JPA_DDL_AUTO` — `update` for initial schema sync, `validate` for locked production
- `CORS_ALLOWED_ORIGINS` — Comma-separated frontend origins (e.g. `http://localhost:5173,https://your-app.vercel.app`)

### Frontend
- `VITE_API_BASE_URL` — Backend API base URL (e.g. `http://localhost:8080`)

---

## Running Locally

### 1. Backend (Spring Boot + Neon PostgreSQL)
Configure `backend/src/main/resources/application-local.properties` (git-ignored) or export `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD`, then run:

```bash
cd backend
./mvnw spring-boot:run -Dspring-boot.run.profiles=local
```
The API starts on `http://localhost:8080`.

### 2. Frontend (React + Vite)
```bash
cd frontend
npm install
npm run dev
```
The app starts on `http://localhost:5173`.

---

## Demo Accounts (Seeded on Empty Database)

| Role | Email | Password |
| --- | --- | --- |
| **Admin** | `aarav.sharma@worksphere.com` | `Admin@123` |
| **Manager** | `priya.verma@worksphere.com` | `Manager@123` |
| **Employee** | `rohan.gupta@worksphere.com` | `Employee@123` |

---

## REST API Overview

- `GET /api/health` — Service health check
- `POST /api/auth/login` — Authenticate and receive JWT + user profile
- `GET /api/auth/me` — Current authenticated user
- `PUT /api/auth/profile` — Update own name or password
- `GET /api/dashboard/summary` — Role-scoped KPIs and report metrics
- `GET /api/users`, `POST /api/users`, `PUT /api/users/{id}`, `PATCH /api/users/{id}/status` — Admin user management
- `GET /api/teams`, `POST /api/teams`, `PUT /api/teams/{id}`, `GET /api/teams/{id}/members` — Team management
- `GET /api/projects`, `POST /api/projects`, `PUT /api/projects/{id}`, `DELETE /api/projects/{id}` — Project management
- `GET /api/tasks`, `POST /api/tasks`, `PUT /api/tasks/{id}`, `PATCH /api/tasks/{id}/status`, `DELETE /api/tasks/{id}` — Task & Kanban management

---

## Deployment (Free Tier)

1. **Database (Neon)**: Use your existing Neon PostgreSQL project and copy the JDBC credentials.
2. **Backend (Render)**: Create a **Web Service** pointing to `backend/` (Docker runtime using `backend/Dockerfile`), and set `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `JWT_SECRET`, `JPA_DDL_AUTO=update`, and `CORS_ALLOWED_ORIGINS`.
3. **Frontend (Vercel)**: Import the repo with Root Directory set to `frontend`, and set `VITE_API_BASE_URL` to your Render backend URL. `frontend/vercel.json` handles SPA routing.

---

## Documentation

- [Project Planning Document](docs/planning-document.pdf)
- [ER Diagram](docs/er-diagram.png)
