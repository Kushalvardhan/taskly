# Taskly – Frontend

React + TypeScript + Vite client for the Taskly backend (`../backend`).

## Features

- **Accounts:** register, sign in, automatic sign-out when the session expires.
- **Organisations:** create one (you become organisation manager) or join with a code (you become an employee).
- **Projects:** list, search and filter; managers create projects; employees join them.
- **Members:** view project members; the organisation manager promotes/demotes project managers (with confirmation).
- **Tasks:** filterable, sortable, paginated list (state kept in the URL); create and edit tasks.
- **Assignments:** set your own status, assign/leave tasks; project managers assign and remove members.
- Responsive from phones to desktops; black/white/grey theme with restrained red/green for warnings and promotions.

## Stack

- **React 19**, **TypeScript**, **Vite**
- **React Router** (data router, lazy-loaded pages)
- **TanStack Query** for server state, **Axios** for HTTP
- **React Hook Form** + **Zod** for forms and validation
- **Tailwind CSS v4** for styling, **lucide-react** icons, **sonner** toasts
- **Context API** for the auth session

## Getting started

```bash
cp .env.example .env   # first time only
npm install
npm run dev            # http://localhost:5173
```

The backend must be running (default `http://localhost:8080`). The browser
calls `/api/...` on the Vite server, which proxies to the backend
(`API_PROXY_TARGET` in `.env`), so CORS is not involved.

| Variable            | Used by                 | Default                 |
| ------------------- | ----------------------- | ----------------------- |
| `VITE_API_BASE_URL` | browser                 | `/api`                  |
| `API_PROXY_TARGET`  | dev and preview servers | `http://localhost:8080` |

**Production:** serve `dist/` behind a reverse proxy that forwards `/api` to
the backend (keep `VITE_API_BASE_URL=/api`), or set `VITE_API_BASE_URL` to
the backend's public URL at build time and allow that origin in the
backend's CORS configuration. Configure the server to return `index.html`
for unknown paths so deep links work.

## Scripts

| Command           | Description                                         |
| ----------------- | --------------------------------------------------- |
| `npm run dev`     | Start the dev server (port 5173)                    |
| `npm run build`   | Type-check and build to `dist/`                     |
| `npm run preview` | Serve the production build (port 4173, with proxy)  |
| `npm run lint`    | Run ESLint                                          |

## Project structure

```
src/
├── components/
│   ├── common/      # Design-system pieces: Button, Input, Select, Modal, ConfirmDialog,
│   │                # Badge, Alert, Pagination, SegmentedControl, Tabs, Skeleton, ...
│   ├── layout/      # RootLayout, AppLayout, AuthLayout
│   ├── project/     # ProjectCard, CreateProjectModal, RoleChangeDialog, ...
│   └── task/        # TaskListRow, TaskFiltersBar, TaskFormModal, AssignMembersModal,
│                    # MyWorkCard, TaskAttributes (status/priority/type/deadline), ...
├── config/          # Environment config
├── context/         # AuthProvider + context definition
├── hooks/           # useAuth, useProjects, useTasks, useTaskFilters, useDocumentTitle, ...
├── pages/           # Route pages (lazy-loaded) and their form schemas
├── routes/          # Router, route guards, path helpers
├── services/
│   ├── api/         # Axios instance, error normalisation, one module per backend area
│   ├── auth/        # Session token holder, persisted auth storage
│   ├── queryClient.ts
│   └── queryKeys.ts # Hierarchical TanStack Query keys
├── types/           # Backend DTO and enum types
└── utils/           # Permissions, task filters, dates, jwt, storage, formatting
```

## Conventions

- **Server state** lives in TanStack Query; after any task action the task
  queries are invalidated, so values the backend calculates (such as a task's
  overall status) always come from the server.
- **Permissions** in `utils/permissions.ts` only decide what to show; the
  backend enforces every rule.
- **Errors:** every API failure becomes an `AppError` (`status`, `message`,
  `fieldErrors`) – see `services/api/apiError.ts`. Field errors are shown
  under the matching input; 5xx details are never shown to users.
- **Dates:** forms use date pickers; a deadline means the end of that day in the
  user's time zone (`utils/dates.ts`).
- **Enums** are `as const` arrays with derived union types (TypeScript `enum`
  is disabled by `erasableSyntaxOnly`).

## Auth

- The JWT from login (or from creating/joining an organisation) is stored in
  `localStorage` and sent as `Authorization: Bearer <token>`.
- Sessions end automatically when the token expires (24h), when the backend
  rejects the token, or when another tab signs out.
