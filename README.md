# CrownMode — AI-Powered E-Commerce Platform

CrownMode is a production-grade full-stack fashion e-commerce platform featuring **semantic vector search with garment-aware hybrid ranking**, a **streaming RAG AI Stylist**, **Redis response caching & rate limiting**, **Google OAuth ID-token sign-in**, **variant-level sizes & multi-image galleries**, and **idempotent Razorpay checkout with atomic stock reservations**.

> **Legacy note:** The original plain-JavaScript MERN app (`backend/` and `frontend/`) has been removed from the active tree and is preserved on GitHub under Git tag **`legacy-mern-v1`**.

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
| Storefront (`frontend-next/`) | Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS 4, TanStack Query |
| Admin Panel (`admin/`) | Vite 5, React 18, React Router 6 (ESM, static `dist/` build) |
| Backend API (`backend-nest/`) | NestJS 11, TypeScript, Mongoose 8, Passport JWT, `class-validator` |
| Database & Vector Search | MongoDB Atlas + `$vectorSearch` (`product_vector_index`) |
| Caching & Rate Limiting | Redis (`ioredis` v6, supports `redis://` and TLS `rediss://`) |
| AI / Embeddings & Chat | `@google/genai` (`gemini-embedding-001` at 768 dims, `gemini-3.5-flash-lite`) |
| Auth | `bcrypt`, `Authorization: Bearer` JWT (`tokenVersion` logout-all), Google OAuth (`google-auth-library`) |
| Payments | Razorpay (`orders.create`, timing-safe HMAC-SHA256 verification & raw-body webhooks) |
| Media | Cloudinary (memory-buffered `multer`, UUID-scoped `public_id`, single & multi-image upload) |
| Tooling & CI | Node 22 LTS, `node:test`, Docker (`node:22-slim`), Docker Compose, GitHub Actions |

---

## Core Engineering Highlights

- **Two-Stage Search (`GET /api/products/suggestions` & `/api/products/semantic-search`):**
  - Instant, zero-AI MongoDB regex autocomplete in the Navbar (`180 ms` debounce, `AbortController`, keyboard navigation).
  - Semantic search powered by `gemini-embedding-001` (`outputDimensionality: 768`, `RETRIEVAL_DOCUMENT` / `RETRIEVAL_QUERY`) and MongoDB Atlas `$vectorSearch` with pre-filters (`available`, `category`, `new_price`, `stock`).
  - Natural-language filter extraction (`category` and INR price bounds) paired with **garment-aware hybrid ranking** so specific garment searches stay sharp while occasion/vibe queries stay semantic.
- **Scalable Pagination & Hybrid Infinite Scroll (`GET /api/products/catalog`):**
  - Compound MongoDB indexes, parallel list/count/`minPrice` queries, server-side sorting, and `?ids=` batch lookup for `/cart` and `/checkout`.
  - Next.js SSR Page 1 feeds TanStack Query `useInfiniteQuery` with `IntersectionObserver` auto-load followed by a `"Load More"` button so the footer stays reachable.
- **Streaming RAG AI Stylist (`POST /api/chat/stream`):**
  - Server-Sent Events over `POST` (`sources` → `delta` → `done` / `error`) with `AbortController` disconnect safety.
  - Single-pass `MATCHED_IDS` header filtering ensures only genuinely matching in-stock product cards are emitted (zero extra LLM call).
  - Versioned Redis response cache (`chat:catalog_version`) with `O(1)` invalidation on product/stock writes, plus atomic rate limiting (`X-RateLimit-*` / `Retry-After`) and graceful fail-open when Redis is offline.
- **Variant-Level Sizes & Multi-Image Galleries:**
  - Ordered `images[]` gallery (up to 6 images, hover peek on desktop, snap-swipe + lightbox on mobile).
  - Normalized `variants[]` (`alpha`, `numeric`, `footwear`, `kids`, `one-size`) with automatic server-side `stock` rollup and dot-safe cart key encoding (`UK 8.5` → `UK 8~5`).
- **Payments, Auth & Inventory Safety:**
  - Strict server-side INR pricing (`amountInPaise`), atomic conditional `findOneAndUpdate` stock reservations (with variant rollback), `Idempotency-Key` race protection, raw-body Razorpay webhooks with `crypto.timingSafeEqual` and `webhook_events` deduplication.
  - Stateless `tokenVersion` revocation (`POST /api/auth/logout-all`), Google ID-token sign-in (explicitly blocking admin accounts from OAuth), and RBAC (`JwtAuthGuard` + `RolesGuard`).

---

## Local Development Quickstart

### Prerequisites
- **Node.js 22 LTS** (`.nvmrc` included in `backend-nest/` and `frontend-next/`)
- MongoDB Atlas cluster with `product_vector_index` active (see [`DEPLOYMENT.md`](./DEPLOYMENT.md))
- Optional: local Redis (or Docker Compose), Gemini API key, Razorpay test-mode keys, and Google OAuth Web Client ID

### 1. Configure Environment Files
```powershell
Copy-Item backend-nest\.env.example backend-nest\.env
Copy-Item frontend-next\.env.example frontend-next\.env.local
Copy-Item admin\.env.example admin\.env
```
Populate `MONGODB_URL`, a strong `JWT_SECRET` (≥ 16 chars), `CLOUDINARY_*`, and optional `GEMINI_API_KEY`, `REDIS_URL`, `RAZORPAY_*`, and `GOOGLE_CLIENT_ID` in `backend-nest/.env`.

### 2. Run Backend + Redis
**Option A — Local Node:**
```powershell
cd backend-nest
npm install
npm run start:dev
```
**Option B — Docker Compose (`backend-nest` + `redis:7-alpine`, MongoDB stays on Atlas):**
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

### 4. CLI Scripts (`backend-nest/`)
```powershell
npm test                                    # Unit tests (node:test via tsx)
npm run backfill:stock -- --dry-run         # Default stock=10 for items missing stock
npm run backfill:embeddings -- --dry-run    # Generate 768-dim Gemini embeddings
npm run seed:admin -- you@example.com       # Promote an existing user to admin
npm run seed:capsule -- --dry-run           # Seed the curated editorial capsule
```

---

## API Route Overview (prefix: `/api`)

| Area | Endpoint | Auth | Purpose |
| --- | --- | --- | --- |
| Health | `GET /api/health` | Public | Server, MongoDB & optional Redis status |
| Auth | `POST /api/auth/signup`, `/login`, `/google` | Public | Signup (`role: 'user'`), login, Google ID-token auth |
| Account | `GET / PATCH /api/auth/me`, `PATCH /api/auth/password`, `POST /api/auth/logout-all` | Bearer | Profile, password rotation, sign out everywhere |
| Addresses | `GET / POST / PATCH / DELETE /api/auth/me/addresses(/:id)` | Bearer | Saved shipping addresses (max 10) |
| Products | `GET /api/products`, `/catalog`, `/suggestions`, `/semantic-search`, `/new-collections`, `/popular/men`, `/:id` | Public | Listing (`?ids=`), pagination, autocomplete, `$vectorSearch`, detail |
| Products | `POST /api/products`, `PATCH /api/products/:id`, `DELETE /api/products/:id` | Admin | CRUD with auto-embedding refresh & cache bust |
| Upload | `POST /api/upload`, `POST /api/upload/multiple` | Admin | Single / batch (max 6) Cloudinary uploads |
| Cart | `GET /api/cart`, `POST /api/cart/items`, `DELETE /api/cart/items/:cartKey`, `POST /api/cart/sync` | Bearer | Variant-keyed cart & guest sync on login |
| Wishlist | `GET /api/wishlist`, `POST /api/wishlist/items`, `DELETE /api/wishlist/items/:id`, `POST /api/wishlist/sync` | Bearer | Wishlist (max 50) & guest sync |
| Chat | `POST /api/chat/stream` | Public (rate-limited) | Grounded streaming RAG AI Stylist (SSE) |
| Orders | `POST /api/orders/checkout`, `POST /api/orders/verify` | Bearer | Atomic reservation + Razorpay init/verify |
| Orders | `GET /api/orders/my`, `GET /api/orders/:id`, `POST /api/orders/:id/cancel` | Bearer | Order history, receipt & cancel/restock |
| Orders | `GET /api/orders`, `POST /api/orders/admin/expire-stale` | Admin | Admin order table & stale reservation expiry |
| Webhook | `POST /api/payments/webhook` | HMAC Signature | Idempotent Razorpay raw-body webhook handler |

---

## Known Trade-Offs

- **JWT storage (`localStorage`):** Chosen in `frontend-next/` and `admin/` for straightforward cross-origin deployment on Vercel/Render. For stronger XSS protection, migrate session tokens into `HttpOnly`, `Secure`, `SameSite` cookies via a Next.js BFF route handler.

---

## Deployment

See [`DEPLOYMENT.md`](./DEPLOYMENT.md) for Render, Vercel, Upstash Redis, MongoDB Atlas Vector Search, Google OAuth, and Razorpay webhook configuration.
