# Centralized Salesforce Multi-Sandbox Student Portal

A centralized, full-stack web portal for managing **one Salesforce Production org**, **30–40 isolated Salesforce Sandbox orgs**, **Colleges**, **Courses**, **Batches**, **Trainers**, **Coordinators**, **Students**, and **Postman API Collections**.

---

## Architecture & Technology Stack

- **Frontend (`frontend/`)**: React 19, React Router v7, Tailwind CSS v4, Axios, Vite
- **Backend (`backend/`)**: Next.js App Router API (`app/api/`), TypeScript, Prisma ORM, PostgreSQL 16
- **Authentication & Isolation**:
  - **Students**: Salesforce **OAuth 2.0 Authorization Code Flow + PKCE (`S256`)** routed strictly to their assigned Sandbox Org. Every callback validates the authenticated `organization_id` and student Salesforce identity before issuing an HttpOnly + CSRF-protected session.
  - **Trainers & College Coordinators**: Salesforce **OAuth 2.0 Authorization Code Flow + PKCE** routed to the configured Production Org with college/batch-scoped access.
  - **Super Admin / Admin**: Portal email/password authentication backed by `bcryptjs` + RBAC permission checks.
  - **Secret Storage**: Salesforce OAuth client secrets, access tokens, and refresh tokens are encrypted at rest with **AES-256-GCM** (`EncryptionService`). No Salesforce credentials, Org IDs, or URLs are hardcoded in source files.

---

## Folder Structure

```
ccc-academy-portal-college/
├── docker-compose.yml            # PostgreSQL 16 service (ccc_academy_portal)
├── backend/                      # Next.js App Router + Prisma API server
│   ├── app/
│   │   └── api/                  # Next.js Route Handlers (/api/*)
│   ├── prisma/
│   │   ├── schema.prisma         # Full normalized multi-sandbox schema
│   │   ├── migrations/           # SQL migrations
│   │   └── seed.ts               # Roles, permissions, policies, initial admin accounts
│   ├── src/
│   │   ├── lib/                  # Auth, AES-256-GCM encryption, env, HTTP/error adapters, Prisma, router
│   │   ├── repositories/         # Dependency container wiring services and Prisma
│   │   ├── services/             # Business logic (auth, salesforce, colleges, students, reports, etc.)
│   │   ├── validators/           # DTO validation schemas (class-validator)
│   │   └── utils/                # Shared domain guards & utilities
│   └── tests/                    # Backend Vitest test suite
└── frontend/                     # React + Tailwind CSS SPA
    ├── src/
    │   ├── components/           # Reusable tables, charts, modals, forms, badges
    │   ├── contexts/             # AuthContext (session + RBAC helpers)
    │   ├── guards/               # ProtectedRoute role isolation
    │   ├── layouts/              # Full-width PortalLayout, Sidebar, Topbar
    │   ├── pages/                # auth/, admin/, coordinator/, trainer/, student/, shared/
    │   └── services/             # Axios client (withCredentials + CSRF) & service modules
    └── tests/                    # Frontend Vitest suite
```

---

## Local Setup & Running

### 1. Start PostgreSQL

Using Docker Compose:

```bash
docker compose up -d
```

Or point `DATABASE_URL` in `backend/.env` to an existing PostgreSQL 16+ database.

### 2. Configure & Start the Backend (`http://localhost:4000`)

```bash
cd backend
cp .env.example .env
# Edit backend/.env with a secure 64-char hex ENCRYPTION_KEY, COOKIE_SECRET, and seed passwords

npm install
npm run prisma:generate
npm run prisma:deploy
npm run prisma:seed
npm run dev
```

Health check endpoint is served at **`http://localhost:4000/api/health`**.

### 3. Configure & Start the Frontend (`http://localhost:5173`)

```bash
cd frontend
cp .env.example .env
# VITE_API_BASE_URL=http://localhost:4000/api

npm install
npm run dev
```

---

## Salesforce Connected App Setup (OAuth 2.0 PKCE)

1. In Salesforce Production and each Sandbox org, create or configure an External Client App / Connected App with:
   - **Callback URL**: `http://localhost:4000/api/auth/salesforce/callback` (or your deployed API origin callback URL)
   - **OAuth Scopes**: `api`, `refresh_token`, `openid`, `profile`, `email`
   - **Require Proof Key for Code Exchange (PKCE)**: Enabled
2. Sign in as Admin in the Portal and open **Salesforce Orgs** (`/admin/sandboxes`) to register:
   - **1 Production Org** (`orgKind = PRODUCTION`, login URL `https://login.salesforce.com` or My Domain) for Trainers & Coordinators.
   - **30–40 Sandbox Orgs** (`orgKind = SANDBOX`, login URL `https://test.salesforce.com` or Sandbox My Domain) with each org's OAuth Client ID, Client Secret (encrypted via AES-256-GCM on save), API version (e.g. `v66.0`), and optionally upload its Postman v2.0/v2.1 Collection JSON under **Postman Collections**.
3. Assign Sandboxes to Batches or Students under **Sandbox Assignments**. Students sign in on `/login` by entering only their registered Student ID or Email — the backend dynamically resolves their Sandbox OAuth URL.

---

## Verification & Tests

Run backend unit/isolation tests and TypeScript build:

```bash
cd backend
npm test
npm run build
```

Run frontend component/routing tests and Vite production build:

```bash
cd frontend
npm test
npm run build
```
