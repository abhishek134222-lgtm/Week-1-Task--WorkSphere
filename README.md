# WorkSphere

Enterprise Project and Task Management System.

WorkSphere helps a company manage projects, teams and tasks in one place, with separate access for Admin, Manager and Employee.

**Status:** Week 1, planning and prototype (in progress)

## Planned Features

- Secure login with role based access
- Dashboards for Admin, Manager and Employee
- Project, team and task management
- Kanban board: To Do, In Progress, Done
- Progress reports

## Tech Stack

| Part | Technology |
| --- | --- |
| Frontend | React, Vite |
| Backend | Java, Spring Boot, Spring Security, JWT |
| Database | PostgreSQL, Spring Data JPA |
| Deployment | Vercel (frontend), Render (backend and database) |

## Project Structure

    worksphere/
    ├── docs/       planning, diagrams, wireframes, screenshots
    ├── frontend/   React application
    └── backend/    Spring Boot REST API

## How It Works

1. The user logs in from the React app.
2. The backend verifies the password and returns a signed token.
3. The frontend sends this token with every request.
4. The backend checks the token and role before reading or changing data.

## Security

- Passwords are stored as BCrypt hashes
- Role checks are enforced on the server
- Secrets are kept in environment variables and never committed

## Documentation

See the [project planning document](docs/planning-document.pdf).
