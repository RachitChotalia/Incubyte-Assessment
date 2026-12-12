# Project Architecture

## 1. Overview & Phased Delivery Strategy

This project is an **Event Ticket Booking Platform** built as a **modular monolith** backend with a **React single-page application (SPA)** frontend, backed by **PostgreSQL**.

Development follows a **two-phase approach**:

- **Phase 1 (Assessment Core — Current Scope):** Implements 100% of the requirements, REST API endpoints, business rules, and UI specified in `Assessment.md` using strict Red-Green-Refactor TDD.
- **Phase 2 (Startup Extensions — Future Scope):** Expands the platform into a full multi-organiser marketplace (`ORGANISER` role, dedicated `venues`, multi-tier `ticket_types` / `booking_items`, `payments` with timed reservation holds, and async `notifications`) on top of Phase 1 module boundaries without rewriting core systems.

---

## 2. Technology Stack

**Language Policy:** Use **JavaScript** across the entire project (backend, frontend, tests, and tooling). Do **not** use TypeScript.

### Frontend
- **UI & Build:** React, Vite, HTML5, CSS3, Tailwind CSS
- **Routing:** React Router (client-side SPA navigation + URL search params for event filters)
- **Server State & API:** Axios + TanStack Query
- **Local UI State:** React built-in state (`useState`, `useReducer`, minimal Context only when needed). *Zustand is omitted in Phase 1.*
- **Testing:** Vitest + React Testing Library

### Backend
- **Runtime & Framework:** Node.js + Express.js
- **Database:** PostgreSQL
  - **Local Development & Testing:** Local PostgreSQL instance (required for fast, isolated, real ACID/concurrency tests)
  - **Deployment:** Supabase Managed PostgreSQL (`DATABASE_URL` pooled + `DIRECT_URL` direct connection for Prisma migrations)
- **ORM:** Prisma (using `Prisma.Decimal` for exact monetary handling and explicit SQL migrations/raw queries for `CHECK` constraints and atomic `UPDATE ... RETURNING` statements)
- **Validation & Security:** Zod (request/env validation), `bcrypt`, `jsonwebtoken`, `cookie-parser`, `helmet`, `cors`, `express-rate-limit`
- **Testing:** Vitest + Supertest (against a real local PostgreSQL test database)

**Infrastructure Constraint:** Do not introduce Redis, message queues, microservices, or unnecessary third-party infrastructure at this stage.

---

## 3. System Architecture & Module Boundaries

The frontend and backend live in separate applications (`frontend/` and `backend/`) communicating over REST/JSON with HTTP-only cookie authentication.

### Backend Modular Monolith (`backend/src/modules/`)

Controllers handle HTTP parsing, Zod validation, and response formatting; services enforce business rules and transactions; repositories encapsulate Prisma and SQL operations.

1. **`auth` & `admin`:**
   - Endpoints: `POST /api/auth/register` (`CUSTOMER` or `ORGANISER`), `POST /api/auth/admin/register` (`ADMIN` starting `PENDING`), `POST /api/auth/login`, `POST /api/auth/admin/login` (approved `ADMIN` + env-backed `MASTER_ADMIN`), `POST /api/auth/logout`, `GET /api/auth/me`, `GET /api/auth/csrf`, plus Master-Admin-only `GET /api/admin/admins`, `POST /api/admin/admins/:id/approve`, `POST /api/admin/admins/:id/reject`.
   - Responsibilities: Password hashing (`bcrypt`), JWT signing/verification, HTTP-only cookie lifecycle, CSRF token issuance/validation, constant-time `MASTER_ADMIN` authentication via `.env` credentials (`MASTER_ADMIN_EMAIL`, `MASTER_ADMIN_PASSWORD`), `authenticate` (enforcing `tokenVersion` + approved `adminStatus`), and `requireRole` middleware.
   - Customer/Organiser registration strictly rejects privileged `ADMIN` / `MASTER_ADMIN` role escalation. Admin requests remain `PENDING` until explicitly approved by `MASTER_ADMIN`.
2. **`users`:**
   - Responsibilities: User repository lookups (including `tokenVersion` and `adminStatus` verification and sanitized DTO projection excluding `passwordHash`).
3. **`events`:**
   - Endpoints: `GET /api/events`, `GET /api/events/search`, `GET /api/events/mine` (Organiser), `GET /api/events/pending` (Admin/Master Admin), `GET /api/events/:id`, `POST /api/events` (Admin/Master Admin published `APPROVED`; Organiser submitted `PENDING`), `POST /api/events/:id/approve` (Admin/Master Admin), `POST /api/events/:id/reject` (Admin/Master Admin), `PUT /api/events/:id` (Admin/Master Admin), `DELETE /api/events/:id` (Admin/Master Admin, soft delete), `POST /api/events/:id/add-seats` (Admin/Master Admin).
   - Responsibilities: Event creation/updates, uniqueness of `eventCode`, organiser proposal approval workflow (`PENDING` events are hidden and unbookable until Admin approval), search/filtering, soft deletion (`deletedAt`), atomic seat additions, and transactional inventory adjustment checks enforcing `approval_status = 'APPROVED'`.
4. **`bookings`:**
   - Endpoints: `POST /api/events/:id/book`, `GET /api/bookings/me`, `POST /api/bookings/:id/cancel`
   - Responsibilities: Atomic ticket booking within DB transactions, historical price calculation/snapshot (`unitPrice`, `totalPrice`), optional `Idempotency-Key` deduplication, owner-only pre-start cancellation with atomic seat restoration, and user booking history preservation even when an event is soft-deleted.
   - *Phase 2 Seam:* Payment confirmation hooks, timed reservation holds (`PENDING` + `expiresAt`), and async notification outbox.
5. **`shared / infrastructure`:**
   - Prisma client singleton, startup env validation, `AppError` domain error hierarchy, central Express error middleware (mapping domain errors + Prisma `P2002`/`P2025` errors), `GET /api/health`, and graceful shutdown (`SIGTERM`/`SIGINT`).
   - Admin capabilities do **not** live in a duplicated `admin` service module; admin routes enforce `requireRole('ADMIN')` and reuse `events` / `users` services directly.

---

## 4. Database Design (Phase 1 PostgreSQL Schema)

All timestamps use `TIMESTAMPTZ` (UTC) to avoid server/client timezone drift on event start comparisons. Monetary values use `DECIMAL(10, 2)` / `NUMERIC(10, 2)` in PostgreSQL and `Prisma.Decimal` in JavaScript—never JS floating-point `Number` arithmetic—to prevent rounding errors.

### Entities & Columns

1. **`users` (`User`)**
   - `id` (UUID, PK)
   - `name` (String, required)
   - `email` (String, unique, normalized lowercase, required)
   - `password_hash` (String, required)
   - `role` (Enum: `CUSTOMER`, `ORGANISER`, `ADMIN`, `MASTER_ADMIN`; default `CUSTOMER`)
   - `admin_status` (Enum: `APPROVED`, `PENDING`, `REJECTED`; default `APPROVED`)
   - `token_version` (Integer, default `1`, required — bumped to revoke active JWTs)
   - `created_at`, `updated_at` (`TIMESTAMPTZ`)

2. **`events` (`Event`)**
   - `id` (UUID, PK)
   - `event_code` (String, unique, trimmed, required)
   - `name` (String, required)
   - `venue` (String, required)
   - `category` (String, required — e.g. `concert`, `conference`, `sports`, `theatre`)
   - `date_time` (`TIMESTAMPTZ`, required)
   - `ticket_price` (`DECIMAL(10, 2)`, required; DB `CHECK (ticket_price >= 0)`)
   - `seats_available` (Integer, required; DB `CHECK (seats_available >= 0)`)
   - `organiser_id` (UUID, nullable FK -> `users.id`, `ON DELETE RESTRICT`)
   - `approval_status` (Enum: `APPROVED`, `PENDING`, `REJECTED`; default `APPROVED`)
   - `deleted_at` (`TIMESTAMPTZ`, nullable — soft delete timestamp)
   - `created_at`, `updated_at` (`TIMESTAMPTZ`)

3. **`bookings` (`Booking`)**
   - `id` (UUID, PK)
   - `user_id` (UUID, FK -> `users.id`, `ON DELETE RESTRICT`)
   - `event_id` (UUID, FK -> `events.id`, `ON DELETE RESTRICT`)
   - `tickets` (Integer, required; DB `CHECK (tickets >= 1)`)
   - `unit_price` (`DECIMAL(10, 2)`, required — price snapshot at booking time; DB `CHECK (unit_price >= 0)`)
   - `total_price` (`DECIMAL(10, 2)`, required — `unit_price * tickets` at booking time; DB `CHECK (total_price >= 0)`)
   - `status` (Enum: `CONFIRMED`, `CANCELLED`; default `CONFIRMED`)
   - `idempotency_key` (String, nullable — paired with `user_id` in unique constraint `UNIQUE (user_id, idempotency_key)`)
   - `booked_at` (`TIMESTAMPTZ`, default `NOW()`)
   - `cancelled_at` (`TIMESTAMPTZ`, nullable)

### Indexes & Soft-Delete Policy
- **Indexes:**
  - `events`: `(deleted_at, date_time)` for upcoming events, `(deleted_at, category, date_time)` for filtered search, `(deleted_at, ticket_price)` for price range queries, unique index on `event_code` (plus case-insensitive check in service).
  - `bookings`: `(user_id, booked_at DESC)` for `GET /api/bookings/me`, `(event_id, status)` for event booking queries, unique `(user_id, idempotency_key)`.
- **Soft Delete Rules (`DELETE /api/events/:id`):**
  - Sets `deleted_at = NOW()` instead of deleting the row.
  - Soft-deleted events are excluded from `GET /api/events`, `GET /api/events/search`, `GET /api/events/:id`, updates, seat additions, and new bookings.
  - Existing `bookings` remain fully readable in `GET /api/bookings/me` with preserved event metadata and historical pricing.

---

## 5. Booking Concurrency & Data Integrity Strategy

PostgreSQL's default `READ COMMITTED` isolation allows read-then-write race conditions if availability is checked in JavaScript before updating. To guarantee zero overbooking and zero double-cancellations:

1. **Booking Flow (`POST /api/events/:id/book`):**
   - Validate `tickets` is a whole integer `>= 1` via Zod.
   - If `Idempotency-Key` header is supplied, return any existing matching `(userId, idempotencyKey)` booking (also handled safely on `P2002` conflict).
   - Inside `prisma.$transaction`:
     - Execute an **atomic conditional `UPDATE ... RETURNING`** on `events` via `prisma.$queryRaw`: decrement `seats_available` by `tickets` only where `id = $eventId AND deleted_at IS NULL AND date_time > NOW() AND seats_available >= $tickets`, returning `id`, `ticket_price`, and updated `seats_available` (and optionally computing `total_price` directly in SQL or via `Prisma.Decimal`).
     - If 0 rows are returned, inspect the event row to throw a precise domain error (`404` missing/deleted, `400/409` past event, or `409` insufficient seats) and roll back.
     - Compute `totalPrice` strictly via `Prisma.Decimal` (`new Prisma.Decimal(unitPrice).mul(tickets)`) or PostgreSQL `NUMERIC` arithmetic—never JavaScript floating-point multiplication—and insert the `Booking` row with `status = 'CONFIRMED'`.
   - Enforce `CHECK (seats_available >= 0)` at the PostgreSQL level as a hard safety backstop.

2. **Cancellation Flow (`POST /api/bookings/:id/cancel`):**
   - Inside `prisma.$transaction`:
     - Fetch booking and associated event `dateTime` (`SELECT ... FOR UPDATE` or lookup + atomic update).
     - Verify existence (`404`), ownership `booking.userId === currentUser.id` (`403`), event has not started `event.dateTime > NOW()` (`400/409`), and current status is `CONFIRMED` (`409` if already cancelled).
     - Execute an **atomic conditional `UPDATE ... RETURNING`**: `UPDATE bookings SET status = 'CANCELLED', cancelled_at = NOW() WHERE id = $id AND user_id = $userId AND status = 'CONFIRMED' RETURNING id, event_id, tickets`.
     - Only if exactly `1` row was returned, atomically increment `events.seats_available` by the returned `tickets` (`UPDATE events SET seats_available = seats_available + $tickets WHERE id = $eventId RETURNING seats_available`).

3. **Add Seats Flow (`POST /api/events/:id/add-seats`):**
   - Validate `seats` is a whole integer `>= 1`.
   - Execute an atomic relative increment (`seats_available = seats_available + $seats`) where `id = $id AND deleted_at IS NULL` so concurrent bookings and seat additions never overwrite one another.

---

## 6. Authentication, Authorization & Security

- **HTTP-Only JWT Cookies:**
  - `POST /api/auth/login` and `POST /api/auth/register` set an HTTP-only signed JWT cookie (`httpOnly: true`, `secure` in production, `sameSite: 'lax'` for same-site / Vite proxy or `'none'` when cross-site HTTPS is required).
  - `GET /api/auth/me` lets the SPA hydrate the current authenticated user and role on boot/refresh (since JS cannot read HTTP-only cookies).
- **Practical Token Revocation (`tokenVersion`):**
  - Each JWT embeds `{ sub, role, tokenVersion }`.
  - `authenticate` middleware verifies the JWT and checks `user.tokenVersion === payload.tokenVersion` via primary-key lookup.
  - `POST /api/auth/logout` clears the auth/CSRF cookies **and** increments `user.tokenVersion` in PostgreSQL. Because all existing JWTs carry the older `tokenVersion`, **no active sessions remain** after logout across any browser, tab, or device—achieving immediate server-side revocation without Redis or a separate session table.
- **CSRF Protection (Signed Double-Submit Cookie):**
  - Uses a cryptographically secure, HMAC-SHA256 **signed double-submit CSRF token** generated with `crypto.randomBytes` and signed with a dedicated server secret (`CSRF_SECRET`, verified via constant-time `crypto.timingSafeEqual`).
  - The signed token is stored in the `csrf_token` cookie and paired with the `X-CSRF-Token` request header (also returned in `/api/auth/csrf`, `/login`, `/register`, and `/me` JSON payloads so it works cleanly in both same-site and cross-domain deployments), alongside `Origin` verification on state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Authorization & Hardening:**
  - Role guards (`requireRole('ADMIN')`) on all admin endpoints.
  - Strict resource ownership checks (`booking.userId === req.user.id`) to prevent IDOR/BOLA.
  - `express-rate-limit` on auth endpoints (brute-force protection) and API routes (disabled or bypassed only when explicitly configured for non-rate-limit test suites).
  - `helmet` security headers, explicit CORS `origin` allowlist with `credentials: true`, `bcrypt` (10–12 rounds), and strict Zod schemas rejecting unknown/privileged fields.

---

## 7. Frontend Architecture (React SPA)

- **Feature-Based Structure:** Group code by domain feature (`auth`, `events`, `bookings`, `admin`) rather than flat generic folders, with shared `lib/apiClient.js` and `lib/queryClient.js`.
- **API & Auth Integration:**
  - Single Axios instance with `withCredentials: true`, automatic `X-CSRF-Token` header attachment, and `401` handling (clearing cached user state cleanly without redirect loops on `/api/auth/me`).
  - Route guards (`ProtectedRoute`, `AdminRoute`) wait for the `/api/auth/me` query before redirecting.
- **State Discipline:**
  - **TanStack Query** owns all server state (`currentUser`, `events`, `eventSearch`, `myBookings`).
  - **React Router URL search params** own search/filter inputs (`name`, `venue`, `category`, date/price ranges).
  - **React local state** owns transient UI controls (ticket quantity selector, modals, form errors).
  - Never optimistically confirm bookings before server confirmation; on `409 Conflict`, display clear feedback and invalidate event queries so updated seat counts render immediately.

---

## 8. Development & TDD Workflow

Development will proceed **chapter by chapter**, completing and verifying all tests before moving to the next chapter:

1. **Strict Red-Green-Refactor:** Write failing unit and integration tests (including probable edge-case and concurrency failures) before writing implementation code.
2. **Real PostgreSQL Integration Tests:** Run Supertest suites sequentially against a dedicated local PostgreSQL test database (truncating tables between tests). Never mock Prisma for transaction/concurrency behavior.
3. **Real PostgreSQL Concurrency Verification:** Integration concurrency tests (`concurrency.test.js`) must run against real local PostgreSQL (not mocks) using concurrent `Promise.all` requests to verify `UPDATE ... RETURNING` behavior under race conditions: simultaneous bookings competing for the last remaining seats (exact success/failure split, zero negative inventory), simultaneous double-cancel attempts (only one cancellation succeeds and seats restore once), and concurrent booking + add-seats operations.
4. **Git & AI Policy Compliance:** Frequent descriptive commits reflecting Red-Green-Refactor progression, `Co-authored-by` trailers where AI assisted, raw chat logs stored in `prompts/`, and a comprehensive `README.md`.

---

## 9. Proposed Project Folder Structure

```text
.
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   ├── schema.prisma
│   │   └── seed.js
│   ├── src/
│   │   ├── config/
│   │   │   ├── db.js                  # PrismaClient singleton + disconnect
│   │   │   └── env.js                 # Startup environment validation
│   │   ├── errors/
│   │   │   └── AppError.js            # Explicit domain error classes
│   │   ├── middleware/
│   │   │   ├── authenticate.js        # JWT cookie + tokenVersion check
│   │   │   ├── authorize.js           # requireRole('ADMIN', ...)
│   │   │   ├── csrf.js                # Double-submit CSRF + Origin check
│   │   │   ├── errorHandler.js        # Domain + Prisma error mapper
│   │   │   ├── rateLimiter.js         # Auth & API rate limiting
│   │   │   └── validate.js            # Zod schema validator
│   │   ├── modules/
│   │   │   ├── auth/
│   │   │   │   ├── auth.controller.js
│   │   │   │   ├── auth.routes.js
│   │   │   │   ├── auth.service.js
│   │   │   │   └── auth.validation.js
│   │   │   ├── bookings/
│   │   │   │   ├── bookings.controller.js
│   │   │   │   ├── bookings.repository.js
│   │   │   │   ├── bookings.routes.js
│   │   │   │   ├── bookings.service.js
│   │   │   │   └── bookings.validation.js
│   │   │   ├── events/
│   │   │   │   ├── events.controller.js
│   │   │   │   ├── events.repository.js
│   │   │   │   ├── events.routes.js
│   │   │   │   ├── events.service.js
│   │   │   │   └── events.validation.js
│   │   │   └── users/
│   │   │       └── users.repository.js
│   │   ├── app.js                     # Express app factory (for Supertest & server)
│   │   └── server.js                  # HTTP listener + graceful shutdown
│   ├── tests/
│   │   ├── helpers/
│   │   │   ├── authHelper.js          # Cookie/CSRF Supertest helpers
│   │   │   └── testDb.js              # Local test DB truncation/reset
│   │   ├── unit/
│   │   └── integration/
│   │       ├── auth.test.js
│   │       ├── bookings.test.js
│   │       ├── concurrency.test.js    # Parallel race-condition tests
│   │       └── events.test.js
│   ├── .env.example
│   ├── package.json
│   └── vitest.config.js
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/                # Navbar, AppLayout
│   │   │   ├── routing/               # ProtectedRoute, AdminRoute
│   │   │   └── ui/                    # Reusable Button, Modal, Badge, Alert
│   │   ├── features/
│   │   │   ├── admin/                 # AdminDashboard, EventFormModal, AddSeatsModal
│   │   │   ├── auth/                  # LoginForm, RegisterForm, authApi, useAuth
│   │   │   ├── bookings/              # MyBookingsView, BookingCard, bookingsApi
│   │   │   └── events/                # EventCard, EventFilters, BookModal, eventsApi
│   │   ├── lib/
│   │   │   ├── apiClient.js           # Axios instance (credentials, CSRF, 401 handler)
│   │   │   └── queryClient.js         # TanStack Query client + query keys
│   │   ├── pages/                     # Route-level page compositions
│   │   ├── App.jsx                    # React Router route configuration
│   │   ├── index.css                  # Tailwind CSS entry
│   │   └── main.jsx
│   ├── tests/
│   │   └── setup.js
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   └── vite.config.js                 # Proxies /api to backend in dev
├── prompts/                           # Unedited AI chat history (Assessment.md)
├── Architecture.md
├── Assessment.md
└── README.md
```

---

## 10. Phase 2 Extension Path (Deferred Until Phase 1 Approval & Completion)

Once Phase 1 passes all assessment requirements and tests, the architecture accommodates Phase 2 cleanly:
- **`ORGANISER` role & `organiser_profiles`:** Add `ORGANISER` to `UserRole` and nullable `organiser_id` FK on `Event` with ownership checks in `events.service.js`.
- **Dedicated `venues` & `ticket_types`:** Normalize `venue` into `venues` and extract `ticket_types` / `booking_items` with deterministic lock ordering (`ORDER BY id`) across multi-item transactions.
- **Payments & Temporary Reservations:** Introduce `PENDING` booking status with `expires_at`, DB-backed cleanup + lazy expiry checks, payment provider webhooks, and idempotent state reconciliation.
- **Async Notifications:** Add an in-DB outbox/event listener decoupled from booking transactions.
