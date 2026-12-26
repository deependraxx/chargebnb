# ChargeBnB — Peer-to-Peer EV Charger Sharing MVP

An Airbnb-style web marketplace where EV drivers can discover, filter, book, and pay for nearby home chargers, and hosts can list their chargers and track earnings.

## Tech Stack
- **Frontend:** React 18, Vite, Tailwind CSS v4, Leaflet, Lucide Icons
- **Backend:** Node.js, Express, **Prisma ORM v6** + **SQLite** (`server/prisma/dev.db`, PostgreSQL-ready)

## Database Commands
```bash
npm run db:push    # Sync Prisma schema to database
npm run db:seed    # Reset & seed demo users, chargers, and bookings
npm run db:studio  # Open visual database browser (Prisma Studio)
```

### Switching to PostgreSQL for Production
1. In `server/prisma/schema.prisma`, change `provider = "sqlite"` to `provider = "postgresql"`.
2. Update `DATABASE_URL` in `server/.env` to your Postgres connection string.
3. Run `npm run db:push && npm run db:seed` (or `npx prisma migrate deploy`).

## Quick Start

```bash
cd "/Users/DeependraSingh/Ai projects/chargebnb"
npm run dev
```

- **Frontend:** http://localhost:5173 (proxies `/api` to port `3001`)
- **Backend API:** http://localhost:3001/api/health

### Production Single-Server Run
```bash
npm run build
npm start
```
Then open http://localhost:3001.

## Features
- **Explore Chargers:** Interactive Leaflet map with custom price pins, hover sync between cards and pins, location search, connector filters (`Type 2`, `CCS2`, `GB/T`, `15A Home`), power slider, max price filter, availability/instant-book toggles, and sorting.
- **Time-Slot Booking & Pricing Calculator:** Date selector, duration picker, live slot availability grid (blocks double-booking), estimated kWh & range gain, and itemized fare breakdown (rate, 10% platform fee, 18% GST on fee).
- **Mock Checkout & Printable Receipts:** Simulated UPI, Card, and Wallet checkout with promo codes (`CHARGE10`, `FIRSTEV`, `GREEN50`). Confirmed bookings unlock the host's exact address, check-in instructions, smart gate PIN, pseudo-QR pass, and printable receipt.
- **My Bookings:** View upcoming, completed, and cancelled reservations; reopen receipts or cancel active slots (releasing them immediately).
- **Host Onboarding & Dashboard:** KPI summary (earnings, active chargers, kWh shared, rating), incoming driver bookings table, pause/resume/edit/delete controls, and a full listing creator with an interactive draggable map pin picker and monthly earnings estimator.
- **Real Authentication & Ownership Control:** Salted `scrypt` password hashing, `HttpOnly` session cookies (`SameSite=Lax`), Bearer token support, Sign up / Log in / Log out, profile editing, route protection (`401`), and per-user ownership checks (`403`) on chargers and bookings. Public charger responses mask exact street addresses and gate PINs until booked.
- **Demo Reset:** Click **Reset demo** in the Host Dashboard (or `POST /api/reset`) to restore seed data anytime.

## Testing & Production Deployment

### Run Automated Tests
```bash
npm test
```

### Deploy with Docker (Render / Railway / Fly.io / VPS)
```bash
docker build -t chargebnb .
docker run -p 3001:3001 \
  -e DATABASE_URL="postgresql://USER:PASSWORD@HOST:5432/chargebnb" \
  -e CLIENT_ORIGIN="https://your-domain.com" \
  -e ALLOW_DEMO_RESET="false" \
  chargebnb
```
A ready-to-use `render.yaml` blueprint and GitHub Actions CI workflow (`.github/workflows/ci.yml`) are included.

### Email Confirmations & Receipts (Resend)
Set these optional environment variables in `server/.env` (locally) or Render's **Environment** tab:
```env
RESEND_API_KEY="re_..."
EMAIL_FROM="ChargeBnB <onboarding@resend.dev>"
```
When configured, ChargeBnB automatically sends HTML welcome emails on signup, booking receipts (with smart gate PIN, invoice & Google Maps directions), host reservation alerts, and cancellation notices. Check `GET /api/health` → `"emailConfigured": true` to confirm it's active.

### Production Hardening Built In
- `helmet` security headers & CSP (allowing map tiles + fonts)
- `express-rate-limit` on API and auth endpoints
- `zod` request validation across all mutating routes
- `Secure` + `HttpOnly` + `SameSite=Lax` cookies in production, `trust proxy` support, and strict `CLIENT_ORIGIN` CORS allowlist
- `POST /api/reset` automatically disabled when `NODE_ENV=production`
- React `ErrorBoundary`, favicon, and OpenGraph meta tags
- Graceful shutdown on `SIGTERM` / `SIGINT` and structured JSON request logs

## Demo Accounts
| Account | Email | Password | Role |
|---|---|---|---|
| Deependra Singh | `deependra@chargebnb.in` | `Charge123!` | Driver & Host (2 listings, 2 bookings) |
| Arjun Nair | `arjun@chargebnb.in` | `Host123!` | Host (Indiranagar 22 kW) |
| Priya Sharma | `priya@chargebnb.in` | `Driver123!` | Driver (MG ZS EV booking) |
