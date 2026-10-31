# Project Components

What each part of the Nursing Simulation System does and how the parts connect.
For setup and day-to-day commands, see the [README](../README.md).

```mermaid
flowchart LR
  Browser["Browser (React app)"] -->|":3000"| Frontend["frontend (nginx)"]
  Browser -->|"/api, /auth :4000"| Backend["backend (Express)"]
  Backend --> AppDB[("app-db: MySQL 8")]
  Backend --> ST["supertokens core"]
  ST --> STDB[("supertokens-db: Postgres 16")]
  Backend -.->|"best-effort"| SMTP["SMTP (Gmail)"]
```

## Docker services (`docker-compose.yml`)

| Service | Image | Purpose |
|---|---|---|
| `app-db` | MySQL 8.0.36 | Application data: users, rooms, templates, scheduled sessions, enrollments, feedback. Loads `database/*.sql` only on first start (empty volume). |
| `supertokens-db` | Postgres 16 | Storage for the SuperTokens core (login identities, password hashes, sessions). |
| `supertokens` | SuperTokens core 11.3 | Checks passwords and issues/refreshes sign-in sessions. Not reachable from outside the server. |
| `backend` | Node 22 (`backend/Dockerfile`) | REST API under `/api` and SuperTokens endpoints under `/auth`. |
| `frontend` | nginx (`frontend/Dockerfile`) | Serves the built React app; `frontend/nginx.conf` sends unknown paths to `index.html` so page URLs work on reload. |

All ports are bound to `127.0.0.1` on the server. `TZ` (default `America/Chicago`) sets the server clock for `app-db` and `backend`.

## Database (`database/`)

| File / table | Holds |
|---|---|
| `create.sql` | Schema; runs only when the MySQL volume is empty. Later column additions go in `COLUMN_MIGRATIONS` (`backend/config/db.js`). |
| `insert.sql` | Seed rooms and session templates. No users. |
| `users` | Local profile for each login: `user_id` (e.g. `NUR12345`), name, email, role, department, `semester` (students, 1-4), temporary-password flags. |
| `rooms` | Physical rooms with a `room_type` (sim lab, debrief, medicine, control, VR, skills, ...). |
| `sessions` | **Templates** (shown as "Templates" in the UI): name, category, typical duration, recommended size, which rooms it needs, who may schedule it. |
| `session_details` | **Scheduled sessions**: a template on a date and time, its owner/instructor (`user_id`), capacity and status (`scheduled`, `in-progress`, `completed`, `cancelled`). |
| `session_detail_rooms` | Rooms booked for a scheduled session, one per purpose. |
| `session_enrollments` | Students in a scheduled session, with attendance. |
| `session_feedback` | One rating (1-5) and comment per enrollment; `viewed_at` marks when the instructor read it. |

## Backend (`backend/`)

### Entry point and configuration

| File | Role |
|---|---|
| `server.js` | Starts Express: security headers, CORS, SuperTokens middleware, routes, `/health`. On startup waits for MySQL and SuperTokens, then listens on `PORT`. |
| `config/db.js` | MySQL connection pool, `db.beginTransaction()` helper, startup wait, and `COLUMN_MIGRATIONS` that add new columns to existing databases. |
| `config/supertokens.js` | SuperTokens setup. Sign-up, email lookup and self-service password reset are switched off; sign-in refuses expired temporary passwords. |
| `config/email.js` | Sends email over SMTP. Never throws; email is best-effort. |
| `config/emailTemplates.js` | HTML emails: enrollment confirmation, 24-hour and 1-hour reminders, temporary password. |
| `middleware/auth.js` | `authenticateUser` loads the signed-in user into `req.user` and blocks other calls until a temporary password is changed. `requireRole(...)` limits a route to roles. |

### Services

| File | Role |
|---|---|
| `services/userAccounts.js` | Creates accounts (SuperTokens login + `users` row), validates name/email/role/semester and the allowed email domain, issues and emails temporary passwords. Used by the admin routes and `make admin`. |
| `services/emailScheduler.js` | Schedules reminder emails before a session. Timers live in memory, so pending reminders are lost on restart. |

### API routes (all under `/api`)

| File | Base path | Main endpoints | Who |
|---|---|---|---|
| `routes/users.js` | `/users` | profile, change password, list users/faculty, student statistics, create/edit/delete user, JSON bulk upload, reset password | admin (most); any signed-in user for profile and password |
| `routes/rooms.js` | `/rooms` | list rooms; create/edit/delete | read: anyone; write: admin |
| `routes/sessionTemplates.js` | `/session-templates` | list (students see only student-schedulable), create/edit/delete | staff for writes |
| `routes/sessionDetails.js` | `/session-details` | list, create, edit, delete scheduled sessions, list a session's enrollments. Rejects room and instructor double-booking. Only the owner can start, revert or complete a session. | staff and session owners |
| `routes/sessions.js` | `/sessions` | read-only views: calendar, my teaching sessions, all teaching sessions (with feedback counts) | signed-in users |
| `routes/enrollments.js` | `/enrollments` | my enrollments, available sessions, enroll/unenroll, record attendance, add walk-in attendees | students enroll; instructors/staff record attendance |
| `routes/feedback.js` | `/feedback` | submit feedback for a completed session, view feedback per session, mark as viewed | students submit; instructors and admins read |

### Scripts

| File | Role |
|---|---|
| `scripts/createAdmin.js` | Creates an admin account. Run through `make admin`, which prompts for the details and passes the password via the environment. |

## Frontend (`frontend/src/`)

### App wiring

| File | Role |
|---|---|
| `index.js` | Loads fonts and the three global stylesheets, initialises SuperTokens, renders `App`. |
| `supertokens.js` | Frontend SuperTokens setup (email/password sign-in, header-based session tokens). |
| `App.js` | Routes. `ProtectedRoute` sends signed-out users to the home page, forces a password change when required, and redirects users whose role cannot open a page. |
| `context/AuthContext.jsx` | `useAuth()`: current user, profile (`role`, `name`, ...), `login`, `logout` (always ends on the home page), and `getIdToken()` for API calls. |
| `services/api.js` | Every backend call, one function per endpoint. Throws an error whose message is the server's readable `message`. |
| `utils/dateTime.js` | `formatDate` ("Sat, Oct 31, 2026") and `formatTime` ("9:00 AM"); reads database dates as local calendar days. |

### Pages

| Route | Component | Who | What it does |
|---|---|---|---|
| `/` | `pages/HomePage` | signed out | Landing page with a Login button. Signed-in users are sent to the Dashboard. |
| `/login` | `pages/LoginPage` | signed out | Sign in. No sign-up; accounts come from an administrator. Signed-in users are sent to the Dashboard. |
| `/change-password` | `pages/ChangePasswordPage` | signed in | Required after a temporary password; also reachable from the account menu. |
| `/dashboard` | `pages/DashboardPage` | all roles | Stat cards, then Happening Now and Coming Up for the user's sessions (admins see all). Owners start (attendance pop-up), go back to scheduled, complete or cancel here. |
| `/calendar` | `components/SessionCalendar` | all roles | Month/week/day calendar of all sessions, colored by status; click a session for details. |
| `/browse` | `pages/BrowseSessionsPage` | students | Enroll in open sessions, or schedule a student-schedulable session. |
| `/my-sessions` | `pages/MySessionsPage` | students | All, enrolled and created sessions by status; unenroll; give feedback on completed sessions; edit or cancel sessions you created. |
| `/manage-sessions` | `components/SessionManagement` | faculty, admin | Table of scheduled sessions with filters; create, edit, delete; view enrolled students. |
| `/manage-students` | `components/StudentManagement` | faculty, admin | Student list with enrollments, attendance rate, feedback count and engagement; search, sort, CSV export, details pop-up. |
| `/session-templates` | `pages/SessionTemplatesPage` | faculty, admin | Template cards with filters; create, edit, delete (delete is admin-only). |
| `/feedback` | `pages/FeedbackPage` | faculty, admin | Completed sessions and their feedback (`FeedbackView`). |
| `/manage-users` | `components/UserManagement` | admin | Users table with role and semester; edit, reset password, delete; JSON bulk upload with preview. |
| `/manage-rooms` | `components/RoomManagement` | admin | Rooms table with type filters; create, edit, delete. |

### Shared components

| Component | Used for |
|---|---|
| `Layout` | Wraps every signed-in page with `Navigation`. |
| `PublicHeader` | Purple header with the MSU logo and app name on the signed-out pages (home and login); links to the home page. |
| `PublicFooter` | Dark purple footer on the signed-out pages: app name and university. |
| `Icon` | Small inline SVG icons (arrows, eye, pencil, trash, people, ban, key) so the app needs no icon package. |
| `Navigation` | Top bar: role-based links and the account menu (initials avatar, change password, sign out). |
| `ErrorBoundary` | Catches unexpected render errors and shows a recovery screen instead of a blank page. |
| `LoadingSpinner` | Loading state: `<LoadingSpinner message="Loading X..." />`. |
| `LoadError` | Shown when a page's data fails to load, with a Try Again button. |
| `FeedbackForm` | Pop-up where a student rates (1-5) and comments on a completed session. |
| `FeedbackView` | Feedback list and average rating for one session; opening it marks faculty's unread feedback as viewed. |

### Styles (`frontend/src/styles/`)

| File | Holds |
|---|---|
| `tokens.css` | Design tokens: brand purple `#49306e` and gold `#febd11`, status colors, fonts, spacing. |
| `base.css` | Element defaults (body, headings, links, scrollbars). |
| `components.css` | Every shared class: page layout, filter bar, buttons, tables, badges, pop-ups, forms, stat cards, states. |
| `*Page.css`, `components/*.css` | Page-specific classes only. Create React App loads all CSS globally, so these must not redefine shared classes. |

## Tooling

| File | Role |
|---|---|
| `Makefile` | `setup`, `up`, `down`, `logs`, `ps`, `infra`, `reset`, `lock`, `admin`, `check-styles` (details in the README). |
| `frontend/scripts/check-styles.pl` | Run by `make up` and `make check-styles`: fails on unbalanced CSS braces or a class defined in more than one stylesheet. |
| `.env.example` | Template for `.env`: database and SuperTokens secrets, URLs, `TZ`, `ALLOWED_EMAIL_DOMAINS`, email settings. |
