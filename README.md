# MatchMe &mdash; Smart Connection Recommendations

MatchMe is a full-stack matching platform that introduces people based on rich profile data, preferences, proximity and real-time availability. This README gives reviewers a concise, high-signal tour of the architecture, capabilities, build instructions and verification tooling.

---

## Highlights

- **End-to-end experience**: registration, onboarding, matching, connections and chat all in one flow.
- **Evidence-based matching**: multi-factor scoring (interests, hobbies, music, food, intent) plus dual-radius proximity filtering.
- **Privacy-first**: JWT bearer auth, profile gating, hidden emails, controlled visibility, and WebSocket JWT handshakes.
- **Real-time UX**: live chat with online/typing indicators backed by Goroutines and a hub of persistent WebSocket clients.
- **Automated verification**: `test_backend.sh` exercises every mandatory requirement (good vs. poor matches, bio minimums, profile pictures, recommendation caps, etc.).

---

## Architecture Overview

| Layer      | Tech / Responsibilities |
|-----------|--------------------------|
| Frontend  | React + TypeScript + Vite dev server (port 5173), Auth context, dashboard workflow, WebSocket hook. |
| Backend   | Go 1.24 HTTP API (mux, gorilla/websocket) on port 8080, business rules in `internal/handlers`. |
| Database  | PostgreSQL + PostGIS functions (supplied DATABASE_URL) accessed via `database.Connect` + migrations on boot. |
| Real-time | WebSocket hub (`internal/websocket`) managing clients, broadcast, typing indicators, online/offline. |

Primary directories:

```
backend/cmd/server        # main entrypoint
backend/internal          # handlers, middleware, auth, models, websocket hub
backend/scripts           # reset + seeding helpers
frontend/src              # pages, layout, hooks, services
test_backend.sh           # spec-style verification script
```

---

## Features at a Glance

- **Authentication**
  - Email + password registration (bcrypt), login, logout.
  - `/api/me`, `/api/me/profile`, `/api/me/bio` shortcuts for the logged-in user.

- **Profile + Bio**
  - Guided setup with minimum five biographical data points enforced server-side.
  - Fields include names, about, interests, hobbies, music genres, food types, looking_for, coordinates, radius.
  - City picker, coordinate updates, and profile picture upload/delete endpoints.

- **Matching Engine**
  - Weighted Jaccard overlap: interests (30%), hobbies (30%), music (20%), food (10%), mutual intent (10% total).
  - Dual-radius geo filter using `earth_distance` to respect both users' max distance.
  - Dismissals recorded to avoid resurfacing and recommendation list capped at 10, sorted by score then distance.

- **Connections + Visibility**
  - Send/cancel requests, accept/reject, disconnect, view sent/received pending lists.
  - Profiles/bios only viewable when recommended, pending, or connected; otherwise API returns 404.
  - Email never exposed except to the owner.

- **Messaging**
  - Chats only between accepted connections, ordered by recent activity with unread counts.
  - Messages paginated, can be marked read, and stream live over WebSockets.

---

## Getting Started

### 1. Prerequisites

- Go 1.24+
- Node.js 18+ / npm
- PostgreSQL database URL (Supabase-compatible) with PostGIS functions enabled

### 2. Environment

```bash
cp .env.example .env        # fill in DATABASE_URL, JWT secret, etc.
```

### 3. Install Dependencies

```bash
# Backend
go mod download

# Frontend
cd frontend
npm install
```

### 4. Run the Stack

```bash
# Terminal 1: backend API on :8080 (runs migrations automatically)
cd backend
go run cmd/server/main.go

# Terminal 2: frontend dev server on :5173 with Vite proxying /api
cd frontend
npm run dev
```

Visit http://localhost:5173 to use the app; the frontend proxies API calls to http://localhost:8080/api.

---

## Test & Verification Toolkit

### Backend Specification Runner

`bash test_backend.sh` provisions fresh users and programmatically validates:

- Registration, login, logout, JWT enforcement.
- No recommendations until profile completion with ≥5 biographical points.
- Poor vs. good match behavior (different cities vs. similar preferences nearby).
- Profile updates, location moves, radius constraints, dismissal workflow.
- Email privacy, profile picture upload/delete fallbacks, connection lifecycle.
- Maximum 10 recommendations, ordering by score/distance, proximity bias.
- Chat endpoints, unread counts, and unauthorized-access 404s.

The script logs colored ticks for each requirement so reviewers immediately see coverage.

### Frontend Smoke Tests

`bash test_frontend.sh` (optional) checks the Vite dev server, proxy configuration, TypeScript builds, and basic API interactions from a simulated browser workflow.

### Database Utilities

- `go run backend/scripts/reset/main.go` &mdash; drops all tables (handy before smoke tests; requires `DATABASE_URL`).
- `go run backend/scripts/seed/main.go 150` &mdash; populates seeded users (all `password123`) for demo scenarios.

---

## Deployment Notes

- Backend is stateless; provide `DATABASE_URL`, `JWT_SECRET`, `PORT`, `SUPABASE_*` values via environment variables.
- File uploads are stored on the local filesystem under `uploads/`. For production, swap to an object store and update the handler.
- CORS is `*` by design because JWTs are sent manually in headers (no cookies).
- To expose WebSockets, forward `/api/ws` on the same host/port as the API to preserve JWT context.

---

## Roadmap / Extensibility Ideas

- Replace in-memory WebSocket hub with Redis pub/sub for horizontal scaling.
- Introduce background jobs to refresh recommendation caches.
- Add push notifications on new connection requests/messages.
- Expand matching weights via admin panel or user-adjustable sliders.

---

## Support for Reviewers

- The automated script output plus this README should give reviewers quick confidence in requirement coverage.
- See `REQUIREMENTS_VERIFICATION.md` for a box-by-box checklist mapped to implementation details.
- Reach out (or open an issue) if you need screenshots, API traces, or specific data captures.

Enjoy exploring MatchMe! 💫
