# CommonGround

**Find your space. Plan your time. Make it yours.**

CommonGround is a location-independent **open-space discovery, visit-planning, reservation, and community intelligence platform**. It connects people with parks, open grounds, waterfronts, sports & recreation venues, community plazas, and event spaces—combining real-time facility discovery, **Parkability** accessibility & comfort intelligence, **CivicSignal** issue reporting, and an access-aware **Plan & Book** engine.

---

## Product Vision

Public spaces are the living room of every city, yet discovering where to go, what you can do there, whether the paths are accessible, and whether a space can be reserved is fragmented across word-of-mouth, static directories, and disconnected municipal portals.

CommonGround unifies the entire journey into one connected experience:

1. **Discover a Location** — Browse freely across cities without forced geolocation or hardcoded defaults.
2. **Explore Open Spaces** — Filter by category, activity, facilities, and access mode.
3. **Understand Facilities & Accessibility** — Inspect operator/demo details alongside community-contributed **Parkability** comfort observations.
4. **Plan & Book** — Select a date, time, visitor count, and activity with access-mode-aware rules (**Open Access**, **Reservable**, **Request Based**).
5. **Manage Your Visits** — Track upcoming plans, confirmed demo bookings, and pending requests in **My Visits**.
6. **Contribute Community Intelligence** — Submit **Parkability** observations and **CivicSignal** issue reports directly on any space.

---

## Key Features

### 1. Multi-Location Discovery & Catalogue (`/`, `/explore`)
- **Zero Hardcoded Defaults**: No single park or city is permanently preselected.
- **Discovery Bar**: Search by city or locality, activity, and visit date.
- **Filterable Directory**: Filter by space category (`Parks and Gardens`, `Open Grounds`, `Waterfront`, `Sports and Recreation`, `Community Spaces`, `Event Spaces`), activity, facilities, and access type.

### 2. Space Detail & Plan-and-Book Engine (`/spaces/[id]`)
- **Three Distinct Access Modes**:
  - **Open Access**: Plan your visit without false booking confirmations.
  - **Reservable**: Select a reservable facility, date, and available time slot with overlap prevention and capacity checks.
  - **Request Based**: Submit a reservation request that remains `Pending` until operator approval.
- **Demo Availability**: Clearly labelled demo listings and demo bookings with generated `CG-XXXXX` references.

### 3. Parkability & CivicSignal (`/parkability`, `/civicsignal`, `/community`)
- **Parkability**: Community-contributed comfort and accessibility observations (path surface, steps/curbs, path width, seating, shade, drinking water, washrooms, obstructions) attached to individual spaces.
- **CivicSignal**: Structured community issue reporting with category selection, image upload, priority, status tracking, and shareable English & Marathi summaries.
- **Unified Community Feed**: Filterable by type, status, and search query, linking back to each space.

### 4. Production Backend & Security Hardening
- **Persistent Server Store** (`src/lib/server/db.ts`): Atomic JSON-backed store in `.data/commonground.json` auto-seeded with multi-city demo data.
- **Authentication & Password Hashing** (`src/lib/server/auth.ts`): `crypto.scryptSync` with per-user 16-byte random salt, `crypto.timingSafeEqual`, and HMAC-SHA256 signed `HttpOnly`, `SameSite=Lax` session cookies.
- **Protected Admin Route** (`/api/admin/overview`): Enforces `401` when unauthenticated and `403` when `role !== "admin"`.
- **Input Sanitization & Rate Limiting** (`src/lib/server/sanitize.ts`, `src/lib/server/rateLimit.ts`): Strips HTML/control characters, validates dates/times/emails, and enforces sliding-window IP rate limits (`429`).
- **Security Headers & CORS** (`next.config.ts`, `src/lib/server/cors.ts`): `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy`, `productionBrowserSourceMaps: false`, and `ALLOWED_ORIGIN` CORS control.

---

## API Reference

| Endpoint | Method | Auth | Description |
|---|---|---|---|
| `/api/health` | `GET` | Public | Health check |
| `/api/spaces` | `GET` | Public | Filterable open-spaces catalogue |
| `/api/bookings` | `GET`, `POST` | Public (Demo) | List or create bookings with overlap & time validation |
| `/api/auth/register` | `POST` | Public | Register user with `scryptSync` password hash |
| `/api/auth/login` | `POST` | Public | Authenticate and set `HttpOnly` session cookie |
| `/api/auth/logout` | `POST` | Public | Clear session cookie |
| `/api/auth/me` | `GET` | Session | Get current authenticated user |
| `/api/admin/overview` | `GET` | Admin (`401`/`403`) | Protected admin stats & pending requests |

---

## Getting Started

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables
cp .env.example .env.local

# 3. Run development server
npm run dev

# 4. Build for production
npm run build
npm run start
```
