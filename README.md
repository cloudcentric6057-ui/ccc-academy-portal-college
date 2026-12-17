# Centralized Salesforce Multi-Sandbox Student Portal

A unified **Next.js Full-Stack Portal** for managing **one Salesforce Production org**, **30–40 isolated Salesforce Sandbox orgs**, **Colleges**, **Courses**, **Batches**, **Trainers**, **Coordinators**, **Students**, and **Postman API Collections**.

---

## Architecture & Technology Stack

- **Unified Full-Stack Application (Root)**: Next.js 15 App Router (`app/`), React 19, React Router v7, Tailwind CSS v4, Recharts, Lucide React, Axios, TypeScript, Prisma ORM, PostgreSQL 16
- **API Route Handlers (`app/api/*`)**: Modular Route Handlers backed by service layers (`src/services/`), dependency container (`src/repositories/`), auth/RBAC/CSRF/rate-limit middleware (`src/lib/`), and DTO validation (`src/validators/`)
- **Authentication & Isolation**:
  - **Students**: Salesforce **OAuth 2.0 Authorization Code Flow + PKCE (`S256`)** & auto-renewing Connected App OAuth routed strictly to their assigned Sandbox Org.
  - **Trainers & College Coordinators**: Salesforce **OAuth 2.0 Authorization Code Flow + PKCE** routed to the configured Production Org (or portal password auth) with college/batch-scoped access.
  - **Super Admin / Admin**: Portal email/password authentication backed by `bcryptjs` + RBAC permission checks.
  - **Secret Storage**: Salesforce OAuth client secrets, access tokens, and refresh tokens are encrypted at rest with **AES-256-GCM** (`EncryptionService`). No Salesforce credentials, Org IDs, or URLs are hardcoded in source files.

---

## Folder Structure

```text
ccc-academy-portal-college/
├── docker-compose.yml            # PostgreSQL 16 service (ccc_academy_portal)
├── app/
│   ├── layout.tsx                # Root HTML layout, fonts, favicons, Tailwind CSS
│   ├── [[...slug]]/page.tsx      # Full-stack frontend client shell entrypoint
│   └── api/                      # Next.js App Router API routes (/api/*)
├── prisma/
│   ├── schema.prisma             # Normalized multi-sandbox schema
│   ├── migrations/               # SQL migrations
│   └── seed.ts                   # Roles, permissions, policies, initial accounts
├── public/
│   └── assets/                   # Logos & favicons
├── src/
│   ├── App.jsx                   # Portal & Homepage client routing
│   ├── components/, contexts/, layouts/, views/, guards/, hooks/, data/, styles/
│   ├── lib/                      # Auth, AES-256-GCM encryption, env, HTTP/error adapters, Prisma, router
│   ├── repositories/             # Dependency container wiring services and Prisma
│   ├── services/                 # Backend business services & Axios frontend API modules
│   ├── validators/               # DTO validation schemas (class-validator)
│   └── utils/                    # Shared frontend & backend helpers
└── tests/                        # Unified Vitest backend + frontend test suite
```

---

## Local Setup & Running

### 1. Start PostgreSQL

Using Docker Compose:

```bash
docker compose up -d
```

Or point `DATABASE_URL` in `.env` to an existing PostgreSQL 16+ database.

### 2. Configure & Start the Unified Portal (`http://localhost:4000`)

```bash
cp .env.example .env
# Edit .env with a secure 64-char hex ENCRYPTION_KEY, COOKIE_SECRET, and DATABASE_URL

npm install
npm run prisma:generate
npm run prisma:deploy
npm run prisma:seed
npm run dev
```

Open **`http://localhost:4000`** for the web application and **`http://localhost:4000/api/health`** for the API health check.

---

## Salesforce Connected App Setup (OAuth 2.0 PKCE)

1. In Salesforce Production and each Sandbox org, configure a Connected App / External Client App with:
   - **Callback URL**: `http://localhost:4000/api/auth/salesforce/callback` (or your deployed domain callback URL)
   - **OAuth Scopes**: `api`, `refresh_token`, `openid`, `profile`, `email`
   - **Require Proof Key for Code Exchange (PKCE)**: Enabled
2. Sign in as Admin and open **Salesforce Orgs** (`/admin/sandboxes`) to register your Production and Sandbox orgs.

---

## Verification & Tests

Run typecheck, unified Vitest suite (backend + frontend), and production build:

```bash
npm run typecheck
npm test
npm run build
```
