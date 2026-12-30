# CrownMode — Production Deployment & Cutover Guide

This guide covers deploying the revamped stack (`backend-nest/`, `frontend-next/`, `admin/`) side-by-side before retiring legacy `backend/` and `frontend/`.

---

## 1. MongoDB Atlas Setup

1. Create a **Vector Search** index in **Atlas → Cluster → Atlas Search / Vector Search → Create Search Index → JSON Editor**:
   - **Collection:** `products`
   - **Index Name:** `product_vector_index`
   ```json
   {
     "fields": [
       { "type": "vector", "path": "embedding", "numDimensions": 768, "similarity": "cosine" },
       { "type": "filter", "path": "available" },
       { "type": "filter", "path": "category" },
       { "type": "filter", "path": "new_price" },
       { "type": "filter", "path": "stock" }
     ]
   }
   ```
   Wait until index status reads **Active**.
2. Run one-time data migrations from `backend-nest/` (pointed at your Atlas `MONGODB_URL`):
   ```bash
   npm run backfill:stock -- --dry-run && npm run backfill:stock
   npm run backfill:embeddings -- --dry-run && npm run backfill:embeddings
   npm run seed:admin -- admin@your-domain.com
   ```

---

## 2. Managed Redis Setup

Use **Upstash Redis** (`rediss://...`, TLS enabled automatically by `ioredis`) or **Render Key Value** (`redis://...`). Copy the connection string into `REDIS_URL` on `backend-nest`.

*(If `REDIS_URL` is omitted temporarily, `backend-nest` still boots cleanly with chat caching disabled and in-memory rate limiting.)*

---

## 3. Backend API (`backend-nest/` on Render Web Service)

- **Service Type:** Web Service
- **Root Directory:** `backend-nest`
- **Build Filter (monorepo isolation):** `backend-nest/**`
- **Runtime:** Node (`NODE_VERSION=22`) — *or Docker using `backend-nest/Dockerfile`*
- **Build Command (Node runtime):** `npm ci && npm run build`
- **Start Command (Node runtime):** `npm run start:prod`
- **Health Check Path:** `/api/health`

### Required & Optional Environment Variables
| Key | Required | Example / Default |
| --- | --- | --- |
| `NODE_ENV` | Yes | `production` |
| `PORT` | Auto (Render) | `5000` (binds `0.0.0.0`) |
| `NODE_VERSION` | Yes (Node runtime) | `22` |
| `MONGODB_URL` | Yes | `mongodb+srv://...` |
| `JWT_SECRET` | Yes (≥ 16 chars) | `crypto.randomBytes(48).toString('hex')` |
| `JWT_EXPIRES_IN` | Optional | `7d` |
| `CORS_ORIGINS` | Yes | `https://<storefront-domain>,https://<admin-domain>` (comma-separated, no trailing slashes) |
| `CLOUDINARY_CLOUD_NAME` | Yes | — |
| `CLOUDINARY_API_KEY` | Yes | — |
| `CLOUDINARY_SECRET_KEY` | Yes | — |
| `GEMINI_API_KEY` | AI features | — |
| `GEMINI_EMBEDDING_MODEL` | Optional | `gemini-embedding-001` |
| `GEMINI_EMBEDDING_DIMENSIONS` | Optional | `768` |
| `GEMINI_TEXT_MODEL` | Optional | `gemini-3.5-flash-lite` |
| `ATLAS_VECTOR_INDEX_NAME` | Optional | `product_vector_index` |
| `REDIS_URL` | Optional (recommended) | `rediss://...` or `redis://...` |
| `CHAT_RATE_LIMIT_MAX` | Optional | `15` |
| `CHAT_RATE_LIMIT_WINDOW_SEC` | Optional | `60` |
| `CHAT_CACHE_TTL_SEC` | Optional | `900` |
| `CHAT_TOP_K` | Optional | `5` |
| `PAYMENT_PROVIDER` | Optional | `razorpay` |
| `RAZORPAY_KEY_ID` | Checkout | `rzp_live_...` or `rzp_test_...` |
| `RAZORPAY_KEY_SECRET` | Checkout | — |
| `RAZORPAY_WEBHOOK_SECRET` | Webhooks | — |
| `ORDER_RESERVATION_TTL_MIN` | Optional | `15` |
| `GOOGLE_CLIENT_ID` | Google Sign-In | OAuth 2.0 Web Client ID (optional at boot; `/api/auth/google` returns `503` if unset) |

---

## 4. Storefront (`frontend-next/`)

### Option A — Vercel (Recommended: avoids free-tier Render cold starts)
- **Root Directory:** `frontend-next`
- **Framework Preset:** Next.js
- **Node.js Version:** `22.x`
- **Environment Variables:**
  - `NEXT_PUBLIC_API_URL=https://<backend-host>` (no trailing slash, no `/api`)
  - `NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_...` *(optional fallback; backend also returns `keyId`)*
  - `NEXT_PUBLIC_GOOGLE_CLIENT_ID=...` *(optional; must match `GOOGLE_CLIENT_ID` on `backend-nest`)*

### Option B — Render Web Service (Docker or Node 22)
- **Root Directory:** `frontend-next`
- **Build Command:** `npm ci && npm run build`
- **Start Command:** `npm run start`
- **Environment Variables:** `NODE_VERSION=22`, `NEXT_PUBLIC_API_URL=https://<backend-host>`, optional `NEXT_PUBLIC_RAZORPAY_KEY_ID`, optional `NEXT_PUBLIC_GOOGLE_CLIENT_ID`

*(If building via `frontend-next/Dockerfile`, pass `--build-arg NEXT_PUBLIC_API_URL=https://<backend-host>` and `--build-arg NEXT_PUBLIC_GOOGLE_CLIENT_ID=<client-id>` at build time because `NEXT_PUBLIC_*` vars are baked into the client bundle.)*

---

## 5. Admin Panel (`admin/` on Render Static Site)

- **Service Type:** Static Site
- **Root Directory:** `admin`
- **Build Command:** `npm ci && npm run build`
- **Publish Directory:** `dist`
- **Environment Variables:**
  - `VITE_API_URL=https://<backend-host>` (no trailing slash, no `/api`)
- **Mandatory SPA Rewrite Rule** (Render → **Redirects/Rewrites**):
  - **Source:** `/*`
  - **Destination:** `/index.html`
  - **Action:** `Rewrite`
  *(Required so hard-refreshing `/orders`, `/addproduct`, or `/listproduct` does not return `404`.)*

---

## 6. Google Auth Platform Setup (Google Sign-In)

1. In **Google Cloud Console → Google Auth Platform → Clients**, create/open an **OAuth 2.0 Web Application** client.
2. Add your **Authorized JavaScript origins** (no trailing slashes):
   - `http://localhost:3000` (local dev)
   - `https://<your-storefront-domain>` (production Vercel / Render URL)
3. Copy the same Web Client ID into:
   - `GOOGLE_CLIENT_ID` on `backend-nest`
   - `NEXT_PUBLIC_GOOGLE_CLIENT_ID` on `frontend-next`
4. No client secret is needed for Google Identity Services ID-token verification (`POST /api/auth/google`). Admin accounts (`role: 'admin'`) are explicitly blocked from Google Sign-In and must use email/password.

---

## 7. Razorpay Webhook Registration

In **Razorpay Dashboard → Settings → Webhooks → Add New Webhook**:
- **Webhook URL:** `https://<backend-host>/api/payments/webhook`
- **Secret:** exact same value as `RAZORPAY_WEBHOOK_SECRET` on `backend-nest`
- **Active Events:**
  - `payment.captured`
  - `order.paid`
  - `payment.failed`

---

## 8. Safe Side-by-Side Cutover Sequence

1. Deploy `backend-nest` to a **new** Render URL (keep legacy `backend/` running).
2. Verify `GET https://<new-backend>/api/health` returns `status: "ok"`, `database: "connected"`, `redis: "connected"`.
3. Deploy `frontend-next` (Vercel/Render) and `admin` (new Render Static Site) pointing to `<new-backend>`.
4. Update `CORS_ORIGINS` on `backend-nest` with the exact final storefront and admin origins.
5. Smoke test live:
   - Browse `/`, `/mens`, `/womens`, `/kids`, `/search`, `/product/[id]`
   - Stream AI Stylist chat (`sources` → `delta` → `done`) and confirm cache hit on repeat
   - Sign in on `admin/` as admin, test edit/upload, check Orders page + hard refresh `/orders`
   - Complete a Razorpay test-mode checkout + confirm webhook delivery returns `200` in Razorpay dashboard
6. Swap custom domains / primary URLs to the new services.

---

## 9. Pre-Retirement Checklist (before deleting legacy `backend/` & `frontend/`)

- [ ] Create a git tag preserving the legacy state (e.g., `git tag legacy-mern-final && git push origin legacy-mern-final`).
- [ ] Confirm zero traffic hits legacy `crownmode-be.onrender.com` / `crownmode-fe.onrender.com`.
- [ ] Confirm Razorpay webhook points to the new `backend-nest` URL.
- [ ] Verify automated Atlas backups and `product_vector_index` status **Active**.
- [ ] Delete legacy `backend/` and `frontend/` directories in a dedicated cleanup PR.
- [ ] Clean up root `package.json` (remove duplicate `cloudinary`/`dotenv` dependencies and outdated scripts pointing at `backend/` & `frontend/`).
- [ ] *(Note: `"backend": "file:.."` inside `frontend/package.json` disappears when `frontend/` is removed.)*
