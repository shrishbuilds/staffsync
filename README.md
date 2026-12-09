# StaffSync — Human Resource Management System

StaffSync is a MERN stack (MongoDB, Express, React, Node.js) application that digitises the
day-to-day HR work of an organisation: employee records, attendance, leave approvals,
announcements and training programmes. It has three access levels — **employee**, **manager**
and **HR** — each with its own dashboard and permissions.

## Screenshots

All screenshots come from the seeded demo data.

**HR dashboard** — headcount, today's attendance, pending leave, department breakdown and quick actions.

![HR dashboard](docs/screenshots/hr-dashboard.png)

**Manager dashboard** — team size, 30-day attendance performance and the leave queue.

![Manager dashboard](docs/screenshots/manager-dashboard.png)

**Employee dashboard** — monthly attendance, leave balance, training progress and announcements.

![Employee dashboard](docs/screenshots/employee-dashboard.png)

**Attendance** — HR view with date, status and department filters, plus per-row correction.

![Attendance](docs/screenshots/attendance.png)

## What each role can do

| Capability | Employee | Manager | HR |
| --- | --- | --- | --- |
| Register / sign in, manage own profile | ✅ | ✅ | ✅ |
| Mark attendance (check in / check out) | ✅ | ✅ | ✅ |
| Apply for leave, cancel a pending request | ✅ | ✅ | ✅ |
| View announcements and training | ✅ | ✅ | ✅ |
| Enrol in training, track own progress | ✅ | ✅ | ✅ |
| View team members, today's status, 30-day attendance | — | ✅ | ✅ |
| Approve / decline direct reports' leave | — | ✅ | ✅ |
| Create and run training programmes, record progress | — | ✅ | ✅ |
| Manage employee records (add, edit, deactivate) | — | — | ✅ |
| Review every leave request in the company | — | — | ✅ |
| Correct or mark attendance for anyone | — | — | ✅ |
| Post, pin, edit and delete announcements | — | — | ✅ |
| Reports: attendance trend, headcount, payroll, training completion | — | — | ✅ |

## Tech stack

**Backend** — Node.js, Express 4, Mongoose 8 (MongoDB), JSON Web Tokens, bcryptjs, CORS,
dotenv, Helmet, express-validator, Morgan.

**Frontend** — React 18, Redux Toolkit, React Router 6, Axios, Bootstrap 5 with a custom design
system, Bootstrap Icons, Vite.

## Project structure

```
staffsync/
├─ server/
│  ├─ src/
│  │  ├─ app.js              Express app (exported for tests)
│  │  ├─ index.js            Boots the API, connects to MongoDB
│  │  ├─ seed.js             Demo company data
│  │  ├─ config/db.js
│  │  ├─ middleware/         auth (JWT + RBAC), validation, error handling
│  │  ├─ models/             User, Employee, Attendance, Leave, Announcement, Training, Notification
│  │  ├─ controllers/
│  │  ├─ routes/
│  │  └─ utils/
│  ├─ tests/                 node:test + supertest integration tests
│  └─ scripts/local-db.mjs   Optional local MongoDB if none is installed
└─ client/
   └─ src/
      ├─ api/client.js       Axios instance + JWT header
      ├─ app/                Redux store, auth slice, toast slice
      ├─ components/         Layout, ProtectedRoute, UI kit
      ├─ hooks/useFetch.js
      └─ pages/              Landing, auth, dashboards, attendance, leaves, …
```

## Setup

### Prerequisites

- Node.js **18 or newer** (the API uses ES modules and Mongoose 8)
- npm 9+
- MongoDB 6+ running locally, or a MongoDB Atlas connection string

### 1. Install dependencies

```bash
cd staffsync
npm run install:all
```

### 2. Configure the API

```bash
cd server
cp .env.example .env
```

Then set at least `JWT_SECRET` to a long random string in `server/.env`.

### 3. Start MongoDB

If MongoDB is already installed and running, skip this step.

```bash
npm run db:local      # from staffsync/, starts a local mongod on 127.0.0.1:27017
```

`db:local` reuses the mongod binary that the test dependency downloads and keeps data in
`server/.data/mongo`, so this is only a convenience for machines without MongoDB installed.
For anything real, use your own MongoDB or Atlas.

### 4. Seed demo data

```bash
npm run seed          # from staffsync/
# or: npm run seed --prefix server -- --force   to wipe and reseed
```

### 5. Run the app

Two terminals:

```bash
npm run server        # API on http://127.0.0.1:5000
npm run client        # UI  on http://127.0.0.1:5173
```

Vite proxies `/api` to the API, so open <http://127.0.0.1:5173>.

### Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| HR | `hr@staffsync.com` | `Hr@12345` |
| Manager | `manager@staffsync.com` | `Manager@123` |
| Employee | `employee@staffsync.com` | `Employee@123` |

The sign-in page fills these in with one click. Self-registration always creates an
**employee** account; manager and HR accounts are created by HR from the employee directory.

## API overview

All routes are prefixed with `/api`. Everything except `health`, `auth/register` and
`auth/login` requires `Authorization: Bearer <token>`.

| Area | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PATCH /auth/profile`, `PATCH /auth/password` |
| Employees | `GET /employees` (HR, paginated), `GET /employees/options`, `GET /employees/team` (manager), `POST /employees` (HR), `PATCH /employees/:id` (HR), `DELETE /employees/:id` (HR, soft delete) |
| Attendance | `POST /attendance/check-in`, `POST /attendance/check-out`, `GET /attendance/today`, `GET /attendance/me`, `GET /attendance/team`, `GET /attendance` (HR), `POST /attendance` (HR), `PATCH /attendance/:id` (HR) |
| Leaves | `POST /leaves`, `GET /leaves/me`, `GET /leaves/team`, `GET /leaves` (HR), `PATCH /leaves/:id/review`, `PATCH /leaves/:id/cancel` |
| Announcements | `GET /announcements`, `POST/PATCH/DELETE /announcements` (HR) |
| Training | `GET /trainings`, `GET /trainings/:id`, `POST/PATCH /trainings` (manager/HR), `DELETE /trainings/:id` (HR), `POST/DELETE /trainings/:id/enrol`, `PATCH /trainings/:id/participants/:employeeId` |
| Notifications | `GET /notifications`, `PATCH /notifications/:id/read`, `PATCH /notifications/read-all` |
| Dashboards | `GET /dashboard/employee`, `GET /dashboard/manager` (manager/HR), `GET /dashboard/hr` (HR), `GET /dashboard/reports` (HR) |

List endpoints accept `page` and `limit` and return
`{ data: [...], meta: { total, page, limit, pages, hasNext } }`.

## Data model

| Collection | Purpose |
| --- | --- |
| `users` | Login accounts: name, unique email, bcrypt password hash, role, linked employee, active flag |
| `employees` | HR record for every staff member: employee code, department, designation, reporting manager, join date, employment type, salary, personal details, skills |
| `attendance` | One row per employee per calendar day (unique compound index), status, check in/out, computed hours |
| `leaves` | Leave requests with type, dates, computed day count, status, reviewer and decision note |
| `announcements` | Company posts with category, audience (all / employees / managers / hr) and pin flag |
| `trainings` | Programmes with dates, capacity, status and embedded participant progress/scores |
| `notifications` | Per-user in-app messages for leave decisions, announcements and training |

Managers are employees with `role: "manager"`; the `manager` field on an employee record is what
scopes every manager screen (team list, leave queue, team attendance). HR is likewise an employee
with `role: "hr"`, so there is a single source of truth for staff data instead of duplicate
`managers` documents.

## Security

- Passwords hashed with bcrypt (10 salt rounds) and never returned by any endpoint.
- Stateless JWT authentication (`7d` by default) sent as a Bearer token.
- Role-based access control on every sensitive route, plus ownership checks for records
  (a manager only sees their direct reports, an employee only their own data).
- Input validation with express-validator; Mongoose schema validation as the second gate.
- Helmet security headers and a CORS allowlist driven by `CLIENT_URL`.
- Protected client routes redirect unauthenticated visitors and block role mismatches.
- 401 responses clear the session; deactivated accounts cannot sign in.

## Testing

```bash
npm test          # from staffsync/ (runs the server suite)
```

The suite uses `node:test`, `supertest` and `mongodb-memory-server`, so it does not touch your
development database. 46 integration tests cover:

- **Authentication** — registration, duplicate accounts, hashing, login, wrong password,
  missing/invalid tokens, role guards, profile updates, password change.
- **Attendance** — check in once, duplicate check-in, check out, monthly summary, HR marking with
  one record per day, filters and pagination, team scoping.
- **Leave management** — application with day count, overlapping requests, validation, manager
  queue, approval permissions, notifications, cancellation rules, HR overview.
- **Employee management** — creation with generated code, duplicate email, search/pagination,
  manager scoping, role changes, deactivation blocking sign-in, self-protection for HR.
- **Dashboards** — employee, manager and HR aggregation plus the HR report payload.

## Optimization notes

- Compound and unique indexes on the hot paths: `attendance (employee, date)`,
  `leaves (status, from)`, `leaves (employee, status, from)`, `employees (manager, status)`,
  `notifications (user, read, createdAt)`, plus a text index for employee search.
- Every list endpoint is paginated and bounded (`limit` capped at 100). `GET /attendance/me`
  returns one selected month (at most 31 rows), so it needs no paging controls.
- Dashboards and reports use MongoDB aggregation pipelines instead of shipping raw documents.
- `.lean()` on read-only queries and `select()` projections to keep payloads small.
- React routes are lazy-loaded with `React.lazy` + `Suspense`, so the initial bundle only ships
  the landing and auth screens.
- Password hashing is the only deliberately expensive operation; sign-in is the only route with
  a bcrypt compare.

## System requirements

The application runs on any modern desktop operating system and needs a MongoDB instance. The
following are the minimum specifications for development and normal use.

### Software requirements

- **Operating system:** Windows 10/11, macOS or a modern Linux distribution. The stack is
  cross-platform and was developed and tested on Windows 11.
- **Node.js (v18 or above):** runtime for the Express API and the Vite development server.
- **npm (v9 or above):** installs the server and client dependencies.
- **MongoDB (v6.0 or above):** primary datastore for users, employees, attendance, leaves,
  announcements, trainings and notifications. A local server or a MongoDB Atlas cluster with a
  connection string both work.
- **React.js (v18):** used for the dashboard, attendance, leave and announcement interfaces.
- **Browser:** the latest Google Chrome, Microsoft Edge or Firefox for using and testing the UI.
- **Express.js (v4):** the web framework behind the REST API.
- **Postman:** optional, for exercising the API endpoints during development.
- **Visual Studio Code:** recommended editor, with its integrated terminal and Git support.

### Hardware requirements

- **Processor:** Intel Core i5 (8th generation or newer) or AMD Ryzen 5 or better, for a smooth
  development loop with the API, bundler and browser open at the same time.
- **RAM:** 8 GB minimum, 16 GB recommended, so the Vite dev server, MongoDB and browser testing
  can run together.
- **Storage:** at least 1 GB free for `node_modules`, the MongoDB data directory and build output.
- **Display:** 1366 × 768 or higher. The layout is responsive and also works on phones and tablets.

## Deployment notes (Render + MongoDB Atlas)

**1. MongoDB Atlas**

- Create a free M0 cluster, a database user and a database named `staffsync`.
- Add a network access rule. Render's outbound IPs can change, so allow `0.0.0.0/0`.
- Copy the `mongodb+srv://…` connection string; it becomes `MONGODB_URI`.

**2. API as a Render Web Service**

- New Web Service from the repository, root directory `staffsync/server`.
- Build command `npm install`, start command `npm start`, health check path `/api/health`.
- Environment variables:
  - `NODE_ENV=production` (the API then listens on `0.0.0.0`).
  - `MONGODB_URI` from Atlas.
  - `JWT_SECRET`, a long random string.
  - `JWT_EXPIRES_IN=7d`, `OFFICE_START=09:30` if the defaults are not wanted.
  - `CLIENT_URL`, the public URL of the static site (comma-separated for several origins).

**3. Demo data**

- Once, from a machine with the repository:
  `MONGODB_URI="<atlas-uri>" npm run seed --prefix server -- --force`
- Do not expose the seed script over HTTP.

**4. Client as a Render Static Site**

- Root directory `staffsync/client`.
- Build command `npm install && npm run build`, publish directory `dist`.
- Environment variable `VITE_API_URL=https://<api-service>.onrender.com/api`. Vite bakes this in
  at build time, so redeploy after changing it.
- Add a rewrite rule `/*` → `/index.html` so client-side routes work on a refresh.

**5. Checks after the first deploy**

- `GET https://<api-service>.onrender.com/api/health` returns `{ "status": "ok" }`.
- Sign in with a seeded account and confirm the dashboard loads; a CORS error here means
  `CLIENT_URL` does not match the static site URL exactly.

Notes: free web services sleep when idle, so the first request after a pause is slow. Tokens are
sent as a Bearer header, so no cookie or same-site settings are needed; Render terminates HTTPS.
