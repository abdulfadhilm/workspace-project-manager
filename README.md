# Workspace Project Manager

Workspace Project Manager is a web application for organising work across workspaces, projects, and tasks. It includes user authentication, role-based workspace access, and a Kanban board for tracking task progress.

## Features

- Email and password authentication
- Workspace creation and membership
- Workspace membership with owner, admin, member, and viewer roles
- Project creation and organisation
- Task management with status and priority
- Five-stage Kanban board
- Task assignment and due-date support through the API
- Dashboard with task progress and overdue counts
- Server-side access checks

## Tech Stack

- Next.js 16
- React 19
- TypeScript
- Tailwind CSS 4
- Better Auth
- PostgreSQL
- Drizzle ORM
- Zod

## Requirements

- Node.js
- npm
- PostgreSQL

## Getting Started

### 1. Install dependencies

    npm install

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and set the required values:

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | Authentication secret (at least 32 characters) |
| `BETTER_AUTH_URL` | Application base URL |

Keep `.env.local` private and never commit credentials.

### 3. Create the database

Create a PostgreSQL database and configure its connection string in `DATABASE_URL`.

### 4. Run migrations

    npm run db:migrate

### 5. Start the application

    npm run dev

Open `http://localhost:3000` in your browser.

### Create an account

The application currently provides a sign-in page but does not include a registration form. Create an account by sending a `POST` request to `/api/auth/sign-up/email` with the following JSON body:

    {
      "name": "Your Name",
      "email": "you@example.com",
      "password": "your-password"
    }

Use `http://localhost:3000/api/auth/sign-up/email` when running locally. After creating an account, sign in through the application.

Sign in with an existing account to access the dashboard.

## Using the Application

1. Sign in with your email and password.
2. Create a workspace.
3. Add projects to the workspace.
4. Create tasks and assign priorities.
5. Move tasks across the Kanban board as work progresses.

The board uses five task statuses:

- Backlog
- To do
- In progress
- In review
- Done

## API

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET`, `POST` | `/api/workspaces` | List and create workspaces |
| `GET`, `POST` | `/api/workspaces/:workspaceId/projects` | List and create projects |
| `GET`, `POST` | `/api/workspaces/:workspaceId/projects/:projectId/tasks` | List and create tasks |
| `PATCH` | `/api/workspaces/:workspaceId/projects/:projectId/tasks/:taskId` | Update a task |
| `ALL` | `/api/auth/*` | Better Auth endpoints |

Workspace, project, and task routes require authentication and enforce workspace access checks.

## Available Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checks |
| `npm test` | Run tests |
| `npm run test:watch` | Run tests in watch mode |
| `npm run db:generate` | Generate database migrations |
| `npm run db:migrate` | Apply database migrations |
| `npm run db:studio` | Open Drizzle Studio |

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE) for details.
