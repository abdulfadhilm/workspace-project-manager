# Workspace Project Manager

Workspace Project Manager is a web application for managing workspaces, projects, and tasks. It includes authentication, role-based access, and a Kanban board.

## Features

- Email and password authentication
- Workspaces with owner, admin, member, and viewer roles
- Project and task management
- Task status and priority tracking
- Five-stage Kanban board
- Task assignments and due dates through the API
- Dashboard with task progress and overdue counts
- Server-side access control

## Tech Stack

- Next.js - Application framework
- React - User interface
- TypeScript - Application logic and type safety
- Tailwind CSS - Styling
- Better Auth - Authentication
- PostgreSQL - Database
- Drizzle ORM - Database queries and migrations
- Zod - Data validation

## Project Structure

```text
Workspace Project Manager/
├── drizzle/              # Database migrations
├── src/
│   ├── app/              # Application pages and API routes
│   ├── db/               # Database schema
│   └── lib/
│       ├── dal/          # Data access and authorization
│       ├── db/           # Database connection
│       └── validation/   # Environment validation
├── tests/
│   ├── api/              # API tests
│   ├── integration/      # Data access tests
│   └── unit/             # Unit and frontend tests
├── .env.example          # Environment variable template
├── drizzle.config.ts     # Database migration configuration
├── next.config.ts        # Next.js configuration
├── package.json          # Dependencies and scripts
├── tsconfig.json         # TypeScript configuration
└── vitest.config.mts     # Test configuration
```

## Requirements

- Node.js
- npm
- PostgreSQL

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure the environment

Copy `.env.example` to `.env.local` and configure:

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection string |
| `BETTER_AUTH_SECRET` | Authentication secret (at least 32 characters) |
| `BETTER_AUTH_URL` | Application base URL |

Keep `.env.local` private and never commit credentials.

### 3. Create the database

Create a PostgreSQL database and set its connection string in `DATABASE_URL`.

### 4. Run migrations

```bash
npm run db:migrate
```

### 5. Start the application

```bash
npm run dev
```

Open `http://localhost:3000` in your browser.

### Create an account

The application does not currently include a registration form. Create an account using the Better Auth email sign-up endpoint:

```bash
curl -X POST http://localhost:3000/api/auth/sign-up/email -H "Content-Type: application/json" -d '{"name":"Your Name","email":"you@example.com","password":"your-password"}'
```

Sign in with the account you created.

## Using the Application

1. Sign in.
2. Create a workspace.
3. Add projects.
4. Create tasks and set their priorities.
5. Move tasks across the Kanban board.

Task statuses:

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
| `GET`, `POST`, `PATCH`, `PUT`, `DELETE` | `/api/auth/*` | Authentication endpoints |

Workspace, project, and task routes require authentication and enforce workspace access.

## Commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Check TypeScript |
| `npm test` | Run tests |
| `npm run db:generate` | Generate migrations |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Open Drizzle Studio |

## License

This project is licensed under the MIT License. See [LICENSE](LICENSE).
