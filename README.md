# EventBook — Full-Stack Event Ticket Booking System

A full-stack **Event Ticket Booking System** built with a **Node.js + Express 5 modular monolith** backend, **PostgreSQL + Prisma ORM** persistence, and a **React + Vite + Tailwind CSS + TanStack Query** single-page application (SPA), developed chapter-by-chapter using strict **Red-Green-Refactor Test-Driven Development (TDD)**.

---

## Project Overview

EventBook allows customers to discover and filter upcoming events, reserve tickets safely under concurrent load, view booking history, and cancel reservations before an event starts. It also provides role-separated workflows for:

- **Customers (`CUSTOMER`)**: Browse/search approved upcoming events, book tickets with real-time seat checks and `Idempotency-Key` support, inspect booking history (even if an event is later soft-deleted), and cancel upcoming bookings.
- **Event Organisers (`ORGANISER`)**: Register via `/register`, propose new events via `/organiser`, and track approval status (`PENDING`, `APPROVED`, `REJECTED`). Unapproved events remain hidden and unbookable until reviewed by an Admin.
- **Administrators (`ADMIN`)**: Request access via `/admin/register` (starts `PENDING` until approved by the Master Admin), sign in via `/admin/login`, publish and manage events (create, update, soft-delete, add seats), and approve or reject Organiser event proposals.
- **Master Admin (`MASTER_ADMIN`)**: Configured via `.env` (`MASTER_ADMIN_EMAIL` and `MASTER_ADMIN_PASSWORD`), signs in via `/admin/login`, holds all Admin capabilities, and is the sole authority able to approve, reject, or revoke regular Admin accounts.

---

## Architecture & Core Engineering Highlights

- **Concurrency-Safe Inventory & Bookings**: Ticket reservations (`POST /api/events/:id/book`), cancellations (`POST /api/bookings/:id/cancel`), seat additions (`POST /api/events/:id/add-seats`), and event approval transitions execute inside PostgreSQL transactions using atomic conditional `UPDATE ... RETURNING` statements paired with PostgreSQL `CHECK (seats_available >= 0)` and `CHECK (tickets >= 1)` constraints.
- **Exact Monetary Arithmetic**: Ticket prices and historical booking totals are stored as PostgreSQL `DECIMAL(10, 2)` and manipulated on the backend with `Prisma.Decimal` (and integer cents in the React UI)—never JavaScript floating-point math.
- **Security & Session Revocation**:
  - HTTP-only `HS256` JWT cookies (`access_token`) with DB-backed `tokenVersion` verification; `POST /api/auth/logout` (or Master Admin rejection) increments `tokenVersion` so all existing sessions across tabs and devices are revoked immediately.
  - Cryptographically random, HMAC-SHA256 **signed double-submit CSRF tokens** (`csrf_token` cookie + `X-CSRF-Token` header) verified with `crypto.timingSafeEqual`, alongside `Origin` / `Referer` allowlist checks, Helmet headers, CORS credentials allowlist, and rate limiting.
  - Timing-safe `.env` comparison (`sha256` + `crypto.timingSafeEqual`) for `MASTER_ADMIN` login and uniform `401` errors on wrong passwords across portals to prevent account/role enumeration.
- **Soft Deletion with Preserved History**: `DELETE /api/events/:id` sets `deleted_at` rather than purging rows, hiding deleted events from future discovery/bookings while preserving complete customer booking history (`GET /api/bookings/me`).
- **Architecture Documentation**: See [Architecture.md](./Architecture.md) for schema, module boundaries, concurrency design, and Phase 2 extension paths.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 19, Vite 7, Tailwind CSS 4, React Router 7, TanStack Query 5, Axios |
| **Backend** | Node.js, Express 5, Prisma 6, Zod, `jsonwebtoken`, `bcrypt`, `helmet`, `cors`, `express-rate-limit` |
| **Database** | PostgreSQL (local PostgreSQL for dev/test; Supabase-compatible pooled + direct URLs) |
| **Testing** | Vitest, Supertest (against real local PostgreSQL), React Testing Library, jsdom, V8 coverage |

---

## Repository Structure

```text
.
├── backend/
│   ├── prisma/
│   │   ├── migrations/          # SQL migrations including CHECK constraints
│   │   ├── schema.prisma        # PostgreSQL schema (User, Event, Booking)
│   │   └── seed.js              # Idempotent seed script
│   ├── src/
│   │   ├── config/              # Environment validation (env.js) & Prisma singleton (db.js)
│   │   ├── errors/              # AppError hierarchy
│   │   ├── middleware/          # authenticate, authorize, csrf, validate, rateLimiter, errorHandler
│   │   ├── modules/
│   │   │   ├── admin/           # Master Admin approval endpoints
│   │   │   ├── auth/            # Customer/Organiser + Admin portal auth, CSRF, /me, logout
│   │   │   ├── bookings/        # Transactional booking, cancellation, history
│   │   │   ├── events/          # Discovery, search, CRUD, add-seats, organiser proposals
│   │   │   └── users/           # User repository & sanitized DTO projection
│   │   ├── app.js
│   │   └── server.js
│   └── tests/                   # Unit + real PostgreSQL integration & concurrency suites
├── frontend/
│   ├── src/
│   │   ├── components/          # AppLayout, Navbar, ProtectedRoute/AdminRoute/OrganiserRoute, UI primitives
│   │   ├── features/            # admin, auth, bookings, events, organiser feature modules
│   │   ├── lib/                 # apiClient (Axios + CSRF + 401 handler), queryClient
│   │   └── pages/               # Route compositions
│   └── tests/                   # Unit & integration tests (React Testing Library + Vitest)
├── docs/screenshots/            # Application screenshots
├── prompts/                     # Unedited AI session transcript
├── Architecture.md
├── Assessment.md
├── package.json                 # Root workspace helper scripts
└── README.md
```

---

## REST API Overview

| Group | Method & Path | Access | Description |
| --- | --- | --- | --- |
| **Health** | `GET /api/health` | Public | Express & PostgreSQL readiness check |
| **Auth** | `GET /api/auth/csrf` | Public | Issues signed CSRF token + HTTP-only cookie |
| **Auth** | `POST /api/auth/register` | Public | Register `CUSTOMER` or `ORGANISER` |
| **Auth** | `POST /api/auth/admin/register` | Public | Submit `ADMIN` access request (`PENDING`) |
| **Auth** | `POST /api/auth/login` | Public | Customer / Organiser login |
| **Auth** | `POST /api/auth/admin/login` | Public | Approved `ADMIN` & env `MASTER_ADMIN` login |
| **Auth** | `GET /api/auth/me` | Authenticated | Hydrate active session & CSRF token |
| **Auth** | `POST /api/auth/logout` | Authenticated | Increments `tokenVersion` & clears cookies |
| **Master Admin** | `GET /api/admin/admins` | `MASTER_ADMIN` | List all Admin requests & statuses |
| **Master Admin** | `POST /api/admin/admins/:id/approve` | `MASTER_ADMIN` | Approve an Admin account |
| **Master Admin** | `POST /api/admin/admins/:id/reject` | `MASTER_ADMIN` | Reject/revoke Admin & invalidate active sessions |
| **Events** | `GET /api/events` | Authenticated | List upcoming approved events (`includePast=true` for Admins) |
| **Events** | `GET /api/events/search` | Authenticated | Filter by `q`, `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| **Events** | `GET /api/events/mine` | `ORGANISER` / Admin | List caller's submitted events |
| **Events** | `GET /api/events/pending` | `ADMIN` / `MASTER_ADMIN` | List Organiser events pending approval |
| **Events** | `GET /api/events/:id` | Authenticated | Fetch active approved event (or own/pending for Organiser/Admin) |
| **Events** | `POST /api/events` | `ADMIN`, `MASTER_ADMIN`, `ORGANISER` | Immediate `APPROVED` for Admins; `PENDING` for Organisers |
| **Events** | `POST /api/events/:id/approve` | `ADMIN` / `MASTER_ADMIN` | Approve pending Organiser event |
| **Events** | `POST /api/events/:id/reject` | `ADMIN` / `MASTER_ADMIN` | Reject pending Organiser event |
| **Events** | `PUT /api/events/:id` | `ADMIN` / `MASTER_ADMIN` | Update event details |
| **Events** | `DELETE /api/events/:id` | `ADMIN` / `MASTER_ADMIN` | Soft-delete event while preserving bookings |
| **Events** | `POST /api/events/:id/add-seats` | `ADMIN` / `MASTER_ADMIN` | Atomically add seats (`{ seats }`) |
| **Bookings** | `POST /api/events/:id/book` | Authenticated | Atomically book tickets (`{ tickets }`, optional `Idempotency-Key`) |
| **Bookings** | `GET /api/bookings/me` | Authenticated | List signed-in user's bookings (newest first) |
| **Bookings** | `POST /api/bookings/:id/cancel` | Booking Owner | Atomically cancel before start & restore seats |

---

## Local Setup & Running Instructions

### Prerequisites

- **Node.js**: v20+ recommended (verified on Node v24.15.0)
- **npm**: v10+
- **PostgreSQL**: v14+ running locally (`localhost:5432`)

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/RachitChotalia/Incubyte-Assessment.git
cd Incubyte-Assessment

npm --prefix backend install
npm --prefix frontend install
```

### 2. Configure PostgreSQL Databases & Environment Files

Create two local PostgreSQL databases (one for development, one for isolated integration tests):

```bash
createdb event_booking_dev
createdb event_booking_test
```

Configure backend development environment (`backend/.env` from `backend/.env.example`):

```bash
cp backend/.env.example backend/.env
```

Update `backend/.env` with your PostgreSQL credentials, strong random 32+ character `JWT_SECRET` and `CSRF_SECRET` values, and your Master Admin credentials (`MASTER_ADMIN_EMAIL` and `MASTER_ADMIN_PASSWORD`).

Configure backend test environment (`backend/.env.test`) with `NODE_ENV=test` pointing to `event_booking_test` (never share the development database with tests).

Configure frontend environment (`frontend/.env` from `frontend/.env.example`):

```bash
cp frontend/.env.example frontend/.env
```

### 3. Run Prisma Migrations, Client Generation & Seed Data

```bash
# Development database
npm --prefix backend run prisma:generate
npm --prefix backend run prisma:deploy
npm --prefix backend run prisma:seed

# Test database (using event_booking_test URL)
DATABASE_URL="postgresql://<user>@localhost:5432/event_booking_test?schema=public" \
DIRECT_URL="postgresql://<user>@localhost:5432/event_booking_test?schema=public" \
npm --prefix backend run prisma:deploy
```

### 4. Start Backend and Frontend Servers

In two terminals (or using root helper scripts):

```bash
# Terminal 1 — Express Backend (default port 5000)
npm run dev:backend

# Terminal 2 — React Vite Frontend (default port 5173, proxies /api -> localhost:5000)
npm run dev:frontend
```

> **macOS Port 5000 Note (AirPlay Receiver):** On macOS Monterey and newer, Control Center's AirPlay Receiver listens on port `5000` by default. If you encounter `EADDRINUSE :::5000`, either disable AirPlay Receiver or run on an alternate backend port without touching committed files:
> ```bash
> PORT=5500 npm --prefix backend run start
> VITE_PROXY_TARGET=http://localhost:5500 npm --prefix frontend run dev
> ```

### Default Demo Accounts (Dev Seed + `.env`)

- **Master Admin**: Configured in `backend/.env` (`MASTER_ADMIN_EMAIL` / `MASTER_ADMIN_PASSWORD`) -> sign in at `/admin/login`
- **Seeded Approved Admin**: `admin@eventbook.local` / `Admin@12345` -> sign in at `/admin/login`
- **Seeded Organiser**: `organiser@eventbook.local` / `Organiser@12345` -> sign in at `/login`
- **Seeded Customer**: `customer@eventbook.local` / `Customer@12345` -> sign in at `/login`

---

## Screenshots

### 1. Customer Event Discovery & URL-Synced Search Filters (`/`)
![Event Discovery Catalog](./docs/screenshots/events-catalog.png)

### 2. Customer Booking History & Cancellation (`/my-bookings`)
![My Bookings View](./docs/screenshots/my-bookings.png)

### 3. Organiser Portal & Event Submission Status (`/organiser`)
![Organiser Portal](./docs/screenshots/organiser-portal.png)

### 4. Master Admin Portal — Admin Approvals (`/admin`)
![Master Admin Approvals](./docs/screenshots/master-admin-approvals.png)

### 5. Admin Dashboard — Event CRUD & Seat Management (`/admin`)
![Admin Dashboard Event Management](./docs/screenshots/admin-dashboard.png)

---

## Test Report

All automated tests and production builds were executed after the final code edits. Backend integration and concurrency suites run sequentially against a real local PostgreSQL test database (`event_booking_test`).

### Summary

| Suite | Command | Result | Coverage (V8) |
| --- | --- | --- | --- |
| **Backend (Unit + Real PostgreSQL Integration & Concurrency)** | `npm --prefix backend test -- --coverage` | **20 files passed, 92 tests passed** (`9.45s`) | **97.47%** Stmts \| **93.89%** Branch \| **99.26%** Funcs \| **97.47%** Lines |
| **Frontend (React Testing Library + Vitest)** | `npm --prefix frontend test -- --reporter=verbose --coverage` | **16 files passed, 58 tests passed** (`1.93s`) | **97.72%** Stmts \| **87.68%** Branch \| **92.16%** Funcs \| **97.72%** Lines |
| **Frontend Production Build** | `npm --prefix frontend run build` | **Passed** (`189 modules transformed`, `480ms`) | — |
| **Total Test Cases** | `npm test` | **36 test files, 150 tests passed (0 skipped, 0 failed)** | — |

### Key Scenarios Covered

- **Database Schema & Concurrency (`concurrency.test.js`, `database.test.js`)**: `Promise.all` race tests verifying zero negative seat inventory when competing for the last remaining seats, atomic `Idempotency-Key` deduplication, atomic double-cancellation blocking (`only 1 succeeds`), concurrent `book + add-seats`, and concurrent `book + soft-delete` consistency.
- **Security & Auth (`auth.test.js`, `authSecurity.test.js`, `adminWorkflow.test.js`, `edgeCasesAndSecurity.test.js`)**: Password hashing (`bcrypt`), HTTP-only cookies, HMAC-signed CSRF validation, Origin checks, `tokenVersion` cross-session revocation on logout and admin rejection, `MASTER_ADMIN` constant-time `.env` authentication, zero portal enumeration on failed credentials, and strict RBAC/ownership checks.
- **Events & Bookings (`eventsAdmin.test.js`, `eventsDiscovery.test.js`, `bookings.test.js`, `bookingsHistory.test.js`)**: Chronological filtering, price/date bounds via `Prisma.Decimal`, historical price snapshots, soft-delete booking preservation, and Admin approval gating for Organiser events.
- **Frontend SPA (`frontend/tests/unit/*.test.{js,jsx}`)**: Auth forms, separate `/admin/login` & `/admin/register` portals, role-based guards (`ProtectedRoute`, `AdminRoute`, `OrganiserRoute`, `GuestOnlyRoute` with open-redirect protection), URL-synced event search, integer-cent booking previews with `409 Conflict` refetch recovery, `My Bookings` history/cancellation, Organiser dashboard, Master Admin dashboard, and global `401` session expiration handling.

---

## My AI Usage

### AI Tools Used

- **Gemini (via Antigravity IDE agentic assistant)**: Used as a pair-architect and TDD implementation partner across the entire development lifecycle.

### How AI Was Used

1. **Architecture Review & Phased Design**: Used Gemini to critically review my initial `Architecture.md` proposal against scalability, PostgreSQL concurrency correctness (`UPDATE ... RETURNING` vs read-then-write races), security (HTTP-only cookies, `tokenVersion` revocation, HMAC-signed double-submit CSRF tokens), monetary accuracy (`Prisma.Decimal` / integer cents), and Phase 1 vs Phase 2 module boundaries.
2. **Chapter-by-Chapter Red-Green-Refactor TDD**: Followed a 15-chapter progression where failing tests (unit, real PostgreSQL integration/concurrency, and React Testing Library UI tests) were written and verified in the Red state before implementing modules in the Green/Refactor state.
3. **Full-Stack Feature Implementation & Extensions**: Collaborated with Gemini to scaffold the Express modular monolith, Prisma schema & SQL constraints, React SPA components/hooks, and the Chapter 13 extension introducing `.env`-backed `MASTER_ADMIN` credentials, separate `/admin/login` and `/admin/register` approval flows, and `ORGANISER` event proposal approvals.
4. **Live Browser Verification & Edge-Case Debugging**: Used AI-assisted live browser verification (`localhost`) and Vitest error diagnosis to surface and fix subtle real-world bugs—such as Express 5 `app.listen` swallowing `EADDRINUSE` when an error parameter wasn't checked in `server.js`, a `401` cache-clearing refetch race in React Query, and a navigation race between `GuestOnlyRoute` and `LoginForm` on `/admin/login`.
5. **Commit Hygiene & Transparency**: Every AI-assisted commit carries a `Co-authored-by: Gemini <noreply@gemini.google.com>` trailer, and the exported unedited session transcript is preserved in [prompts/antigravity-session-transcript.jsonl](./prompts/antigravity-session-transcript.jsonl) (with local `.env` secrets redacted per guidelines).

### Reflection on AI Impact

Using AI in an architect-led, test-first workflow significantly accelerated boilerplate, migration scripting, and exhaustive test matrix generation—especially real PostgreSQL concurrency and security boundary tests that are often skipped under time pressure. At the same time, keeping strict human approval checkpoints at every chapter and insisting on real database/browser checks prevented subtle runtime mismatches from slipping past mocks. Overall, AI elevated test depth, security discipline, and delivery speed while keeping all architectural decisions intentional and verifiable.
