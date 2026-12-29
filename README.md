# CrownMode — AI-Powered E-Commerce Platform

CrownMode is a production-oriented full-stack e-commerce platform revamped from a legacy single-file Express/CRA app into a modular, type-safe monorepo featuring **semantic vector search**, a **streaming RAG shopping assistant**, **Redis response caching & rate limiting**, and **idempotent Razorpay checkout with atomic stock reservations**.

> Legacy `backend/` and `frontend/` remain untouched in this repository for safe side-by-side cutover. See [`DEPLOYMENT.md`](./DEPLOYMENT.md) for the production rollout and pre-retirement checklist.

---

## Architecture

```mermaid
flowchart LR
  Storefront["frontend-next\n(Next.js 15 App Router + TS)"]
  Admin["admin\n(Vite 5 + React 18)"]
  API["backend-nest\n(NestJS 11 + TypeScript)"]
  Atlas[("MongoDB Atlas\n+ Vector Search")]
  Redis[("Redis\n(Cache + Rate Limit)")]
  Gemini["Google Gemini API\n(Embeddings + Streaming LLM)"]
  Razorpay["Razorpay\n(Orders + HMAC Webhooks)"]
  Cloudinary["Cloudinary\n(Product Media)"]

  Storefront -->|"REST + SSE POST"| API
  Admin -->|"Bearer JWT REST"| API
  API --> Atlas
  API --> Redis
  API --> Gemini
  API --> Razorpay
  Razorpay -->|"POST /api/payments/webhook"| API
  API --> Cloudinary
```

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Storefront (`frontend-next/`) | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Admin Panel (`admin/`) | Vite 5, React 18, React Router 6 (ESM, static `dist/` build) |
| Backend API (`backend-nest/`) | NestJS 11, TypeScript, Mongoose 8, Passport JWT, `class-validator` |
| Database & Vector Search | MongoDB Atlas + `$vectorSearch` (`product_vector_index`) |
| Caching & Rate Limiting | Redis (`ioredis` v6, supports `redis://` and TLS `rediss://`) |
| AI / Embeddings & Chat | `@google/genai` (`gemini-embedding-001` at 768 dims, `gemini-3.5-flash-lite`) |
| Payments | Razorpay (`orders.create`, timing-safe HMAC-SHA256 verification & webhooks) |
| Media | Cloudinary (memory-buffered `multer`, UUID-scoped `public_id`) |
| Tooling & CI | Node 22 LTS, Docker (`node:22-slim`), Docker Compose, GitHub Actions |

---

## Core Engineering Highlights

- **Semantic Search (`GET /api/products/semantic-search`):**
  - Embeds products with `gemini-embedding-001` (`outputDimensionality: 768`, `RETRIEVAL_DOCUMENT`) and search queries with `RETRIEVAL_QUERY`.
  - Uses MongoDB Atlas `$vectorSearch` with pre-filters on `available`, `category` (`men` / `women` / `kid`), `new_price`, and `stock`, explicitly excluding raw `embedding` vectors from API responses.
- **Streaming RAG Shopping Assistant (`POST /api/chat/stream`):**
  - Streams Server-Sent Events over `POST` (`sources` → `delta` → `done` / `error`) with `X-Accel-Buffering: no` and `AbortController` disconnect cleanup.
  - Instructs `gemini-3.5-flash-lite` to output a strict `MATCHED_IDS` header line so only genuinely matching product cards are emitted (zero extra LLM call; prevents unrelated cards on off-catalog queries).
  - Deduplicates candidates by normalized product name and filters to `inStockOnly: true`.
  - Caches single-turn responses in Redis keyed by `chat:v<catalogVersion>:<sha256(...)>` and invalidates automatically via `bumpCatalogVersion()` on product or stock changes.
  - Enforces atomic Lua-script fixed-window rate limiting with `X-RateLimit-*` / `Retry-After` headers and a bounded in-memory fallback when Redis is offline.
- **Payments & Inventory Safety (`src/orders/`):**
  - All prices and totals are computed strictly server-side from MongoDB (`new_price` → integer `amountInPaise`).
  - Atomic conditional `findOneAndUpdate` stock reservation (`stock: { $gte: quantity }`) with compensating rollback eliminates overselling under concurrent requests.
  - Checkout honors `Idempotency-Key` (backed by a unique `partialFilterExpression` compound index `{ userId, idempotencyKey }`).
  - Public `POST /api/payments/webhook` verifies `x-razorpay-signature` against raw request bytes (`rawBody: true`) using `crypto.timingSafeEqual`, deduplicates `x-razorpay-event-id` in `webhook_events` (30-day TTL), and deletes the marker on unexpected failure so retries reprocess cleanly.
  - Cart items are cleared only by the winning caller that atomically transitions an order from `pending` → `paid`.
- **Security & Validation:**
  - Strict `bcrypt` password hashing (no plaintext fallback), `Authorization: Bearer <token>` JWT auth, `RolesGuard` RBAC protecting admin writes, strict global `ValidationPipe` (`whitelist`, `forbidNonWhitelisted`, `transform`), and unique `crownmode/<slug>-<uuid>` Cloudinary `public_id` values.

---

## Local Development Quickstart

### Prerequisites
- **Node.js 22 LTS** (`.nvmrc` files included in `backend-nest/` and `frontend-next/`)
- MongoDB Atlas cluster with `product_vector_index` created (see [`DEPLOYMENT.md`](./DEPLOYMENT.md))
- Optional: local Redis (or Docker Compose) & Razorpay test-mode keys & Gemini API key

### 1. Configure Environment Files
```powershell
Copy-Item backend-nest\.env.example backend-nest\.env
Copy-Item frontend-next\.env.example frontend-next\.env.local
Copy-Item admin\.env.example admin\.env
```
Populate `MONGODB_URL`, a strong `JWT_SECRET` (≥ 16 chars), `CLOUDINARY_*`, and optional `GEMINI_API_KEY`, `REDIS_URL`, and `RAZORPAY_*` in `backend-nest/.env`.

### 2. Run Backend + Redis (Option A: Local Node, Option B: Docker Compose)
**Option A — Local Node:**
```powershell
cd backend-nest
npm install
npm run start:dev
```
**Option B — Docker Compose (`backend-nest` + `redis:7-alpine`, Mongo stays on Atlas):**
```powershell
docker compose up --build
# Include the containerized Next.js storefront:
docker compose --profile full up --build
```

### 3. Run Storefront & Admin Panel
```powershell
# Terminal 2: Next.js storefront (http://localhost:3000)
cd frontend-next
npm install
npm run dev

# Terminal 3: Vite admin panel (http://localhost:5173)
cd admin
npm install
npm run dev
```

### 4. One-Time CLI Scripts (`backend-nest/`)
```powershell
# Backfill default stock=10 for legacy products missing a stock field
npm run backfill:stock -- --dry-run
npm run backfill:stock

# Generate 768-dim Gemini embeddings for products
npm run backfill:embeddings -- --dry-run
npm run backfill:embeddings

# Promote a signed-up user to admin (sign up via /login or POST /api/auth/signup first)
npm run seed:admin -- you@example.com
```

---

## API Route Overview (prefix: `/api`)

| Area | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| Health | `GET /api/health` | Public | Server, MongoDB & Redis status |
| Auth | `POST /api/auth/signup`, `POST /api/auth/login`, `GET /api/auth/me` | Public / Bearer | Account signup (`role: 'user'`), login, profile |
| Products | `GET /api/products`, `/new-collections`, `/popular/men`, `/semantic-search`, `/:id` | Public | Listing, curated shelves, `$vectorSearch`, detail |
| Products | `POST /api/products`, `PATCH /api/products/:id`, `DELETE /api/products/:id` | Admin | CRUD with auto-embedding refresh & cache bust |
| Upload | `POST /api/upload` | Admin | Multipart image upload (`product`) → Cloudinary |
| Cart | `GET /api/cart`, `POST /api/cart/items`, `DELETE /api/cart/items/:productId` | Bearer | Dynamic cart map (`Map<string, number>`) |
| Chat | `POST /api/chat/stream` | Public (rate-limited) | Grounded streaming RAG assistant (SSE) |
| Orders | `POST /api/orders/checkout`, `POST /api/orders/verify` | Bearer | Atomic reservation + Razorpay init/verify |
| Orders | `GET /api/orders/my`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel` | Bearer | Customer order history, detail & cancel |
| Orders | `GET /api/orders`, `POST /api/orders/admin/expire-stale` | Admin | Admin order table & stale reservation expiry |
| Webhook | `POST /api/payments/webhook` | HMAC Signature | Idempotent Razorpay event handler |

---

## Known Trade-Offs

- **JWT storage (`localStorage`):** Chosen in `frontend-next/` and `admin/` for straightforward cross-origin deployment on Vercel/Render. For stronger XSS protection, migrate session tokens into `HttpOnly`, `Secure`, `SameSite` cookies via a Next.js BFF route handler.
- **Standalone Next.js multiple lockfiles:** Root `package-lock.json` coexists with `frontend-next/package-lock.json` until legacy apps are retired; `next build` logs a benign workspace-root notice.

---

## Deployment

See [`DEPLOYMENT.md`](./DEPLOYMENT.md) for Render, Vercel, Upstash Redis, MongoDB Atlas Vector Search, Razorpay webhook setup, and the pre-retirement checklist for legacy `backend/` and `frontend/`.
