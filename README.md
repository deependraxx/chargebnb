# ⚡ ChargeBnB — Peer-to-Peer EV Charger Sharing Marketplace

An Airbnb-style full-stack web marketplace where EV drivers discover, filter, book, and review nearby home chargers — and hosts list unused driveway/wallbox hours, approve requests, upload real photos, and track earnings.

**Live App:** [chargebnb.onrender.com](https://chargebnb.onrender.com/) · **Health Check:** [`/api/health`](https://chargebnb.onrender.com/api/health)

---

## Features

### For EV Drivers
- **Interactive Map & Search:** Split list + sticky Leaflet map powered by keyless **OpenStreetMap** tiles (automatic **Esri World Street Map** fallback), custom price pins synced on hover, and a floating mobile `Show map / Show list` toggle.
- **Live Geolocation & Radius Filter:** One-tap **Near me** GPS tracking with a pulsing user marker, accuracy halo ring, true server-side **Haversine distance** calculation, and radius filtering (`2 km` – `25 km`).
- **Smart Filters & Sorting:** Search neighborhoods/chargers, filter by connector (`Type 2`, `CCS2`, `GB/T`, `15A Home`), minimum speed (kW), max price, `Available now`, and `Instant book`.
- **Time-Slot Booking & Pricing Calculator:** Live slot availability grid with atomic database transactions preventing race-condition double-bookings, estimated kWh & range gain, platform fee, GST, and promo codes (`CHARGE10`, `FIRSTEV`, `GREEN50`).
- **Receipts & Directions:** Printable booking receipts with smart gate PIN, pseudo-QR check-in pass, exact address (masked until confirmed/approved), and one-tap **Google Maps Directions**.
- **Verified Reviews:** Leave star ratings and reviews strictly on completed/confirmed bookings; charger average ratings recalculate transactionally.

### For Hosts
- **Listing Management & Map Pin Picker:** Create, edit, pause/resume, and delete charger listings with a draggable map pin picker, **Use my location** button, amenities, smart gate PIN, and monthly earnings estimator.
- **Real Charger Photo Uploads:** Upload up to 5 JPEG/PNG/WebP photos per charger with automatic client-side canvas compression, server-side **magic-byte validation**, cover photo selection, and persistent storage in **Neon PostgreSQL** (`ChargerPhoto` table) served with immutable caching.
- **Approval & Completion Workflow:** Non-instant chargers create **`pending`** requests (gate PIN & address stay hidden until approved). Approve/decline requests or mark confirmed sessions complete with automatic email updates.
- **Live Host Dashboard:** KPI cards, **7-day payout bar chart**, per-charger earnings breakdown, status filter tabs, and inline reservation actions.

### Platform, Auth & UX
- **Real Authentication & Authorization:** Signup/login/logout with salted `scrypt` password hashing, `HttpOnly; SameSite=Lax` (`Secure` in prod) session cookies, Bearer token support, profile editing, route protection (`401`), and per-user ownership guards (`403`).
- **Transactional Emails (Resend):** Branded HTML welcome emails, booking confirmation receipts (with gate PIN & directions), host reservation alerts, session-completed review prompts, and cancellation notices.
- **Light / Dark Mode:** Zero-flash persisted theme toggle in the navbar covering all surfaces, modals, tables, and darkened Leaflet map tiles (printed receipts always render crisp light).
- **Production Hardening:** `helmet` security headers & CSP, `express-rate-limit`, `zod` request validation, strict `CLIENT_ORIGIN` CORS allowlist, `trust proxy`, React `ErrorBoundary`, structured JSON logs, graceful shutdown, and gated demo reset.

---

## Tech Stack

| Layer | Technologies |
|---|---|
| **Frontend** | React 18, Vite 6, Tailwind CSS v4, Leaflet, Lucide Icons |
| **Backend** | Node.js 22, Express 4, Zod, Helmet, Express Rate Limit, Resend REST API |
| **Database** | **Neon PostgreSQL** + **Prisma ORM v6** (`User`, `Session`, `Charger`, `ChargerPhoto`, `Booking`, `Review`) |
| **DevOps** | Docker (multi-stage non-root), Render (`render.yaml`), GitHub Actions CI (`.github/workflows/ci.yml`) |

---

## Quick Start (Local)

```bash
git clone https://github.com/deependraxx/chargebnb.git
cd chargebnb
npm run install:all
```

Create `server/.env` (copy from `server/.env.example`) and set your PostgreSQL `DATABASE_URL`:

```bash
npm run db:push    # Sync Prisma schema to PostgreSQL
npm run db:seed    # Seed demo users, chargers, bookings & reviews
npm run dev        # Run API (3001) + Vite frontend (5173)
```

- **Frontend:** `http://localhost:5173`
- **API:** `http://localhost:3001/api/health`
- **Visual DB Browser:** `npm run db:studio`

---

## Environment Variables

### Server (`server/.env` or Render dashboard)
| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | Yes | PostgreSQL connection string (Neon / Supabase / Render / local) |
| `PORT` | No | Server port (default: `3001`) |
| `NODE_ENV` | No | `production` enables `Secure` cookies & disables demo reset by default |
| `CLIENT_ORIGIN` | Prod | Comma-separated allowed CORS origins (e.g. `https://chargebnb.onrender.com`) |
| `TRUST_PROXY` | Prod | `true` behind Render/Railway/Nginx/Cloudflare |
| `ALLOW_DEMO_RESET` | No | Keep `false` in production so `POST /api/reset` stays blocked (`403`) |
| `RESEND_API_KEY` | Optional | Resend API key for automated emails & receipts |
| `EMAIL_FROM` | Optional | Sender address (default: `ChargeBnB <onboarding@resend.dev>`) |
| `RAZORPAY_KEY_ID` | Optional | Razorpay key ID (`rzp_test_...` or `rzp_live_...`); falls back to mock checkout if unset |
| `RAZORPAY_KEY_SECRET` | Optional | Razorpay key secret (strictly server-side for order creation, HMAC verification & refunds) |
| `RAZORPAY_WEBHOOK_SECRET` | Optional | Secret for verifying `POST /api/payments/webhook` signatures |

### Client (`client/.env` or Docker build arg)
| Variable | Description |
|---|---|
| `VITE_HIDE_DEMO_LOGIN` | Set `true` in production to hide quick demo login pills |

---

## Testing & Deployment

### Automated Tests & Build
```bash
npm test       # Runs Node test suite (auth, headers, zod, race-condition bookings, reviews)
npm run build  # Builds production React bundle into client/dist
```

### Deploy with Docker
```bash
docker build -t chargebnb .
docker run -p 3001:3001 \
  -e DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/chargebnb" \
  -e CLIENT_ORIGIN="https://your-domain.com" \
  -e ALLOW_DEMO_RESET="false" \
  chargebnb
```

Or deploy in one click on **Render** using the included [`render.yaml`](render.yaml) Blueprint (connects directly to Neon PostgreSQL and runs `prisma db push` on boot).

---

## Roadmap
- ~~Real payments (**Razorpay** checkout, HMAC verification & auto-refunds)~~ — built! Add `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET` to activate.
- Host split payouts (**Razorpay Route** / **Stripe Connect**)
- Forgot / reset password & email verification flows
- Driver ↔ Host in-app messaging
- Smart wallbox live status & metered kWh billing (**OCPP 1.6J/2.0.1**)
