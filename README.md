# Workspace Project Manager

Workspace Project Manager is a multi-user application for organising workspaces, projects and tasks.

## Features

- Email and password authentication
- Workspace creation and membership
- Project creation within workspaces
- Task creation with priority and status
- Kanban board with five workflow stages
- Server-side workspace access checks
- PostgreSQL persistence
- Responsive dashboard

## Technology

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
- PostgreSQL 17 or compatible version

## Getting started

### 1. Install dependencies

    npm install

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and configure your local values.

Required variables:

- `DATABASE_URL`
- `BETTER_AUTH_SECRET` (at least 32 characters)
- `BETTER_AUTH_URL`

Never commit `.env.local` or expose its credentials.

### 3. Apply database migrations

Create the PostgreSQL database configured in `DATABASE_URL`, then run:

    npm run db:migrate

### 4. Start the application

    npm run dev

Open http://localhost:3000.

### 5. Create an account

Account registration is handled through the Better Auth email sign-up API. The current application interface provides sign-in.

## Available commands

| Command | Description |
| --- | --- |
| `npm run dev` | Start development server |
| `npm run build` | Create production build |
| `npm run start` | Start production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript checks |
| `npm run db:generate` | Generate migrations |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Open Drizzle Studio |

## Project structure

    src/
      app/
        api/
        globals.css
        layout.tsx
        page.tsx
      db/
        schema/
      lib/
        dal/
        db/
        validation/
        auth.ts
        errors.ts

    drizzle/

## Task workflow

Tasks move through five stages:

1. Backlog
2. To do
3. In progress
4. In review
5. Done

The current interface supports task titles and priorities. The task API also supports descriptions, assignees and due dates.

## Security

- Better Auth handles authentication.
- Workspace access is checked on the server.
- Project and task operations verify workspace access.
- Task assignees are checked against workspace membership.
- Environment credentials are kept outside version control.

## Scope

The current application focuses on workspace, project and task management. Advanced collaboration and administrative features are outside the current scope.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
