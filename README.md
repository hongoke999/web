# Match-Me

A matching application built with Go backend and React frontend.

## Quick Start (Both Backend & Frontend)

Run both servers at once:

```bash
./start.sh
```

This will start:
- Backend on `http://localhost:8080`
- Frontend on `http://localhost:5173`

Press `Ctrl+C` to stop both servers.

## Backend Setup

### Prerequisites
- Go 1.19+
- SQLite (default) or PostgreSQL

### Running Backend

**Option 1: Using Makefile**
```bash
make dev
```

**Option 2: Direct command**
```bash
ENVIRONMENT=development DATABASE_URL=sqlite://matchme.db go run backend/main.go
```

**Option 3: Using .env file**
```bash
cp .env.development .env
go run backend/main.go
```

Backend will run on `http://localhost:8080`

## Frontend Setup

### Prerequisites
- Node.js 18+
- npm or yarn
- Backend server running on port 8080

### Installation

1. Navigate to frontend directory:
```bash
cd frontend
```

2. Install dependencies (first time only):
```bash
npm install
```

3. Start the development server:
```bash
npm run dev
```

4. Open your browser to `http://localhost:5173`

### Available Frontend Commands

- `npm run dev` - Start development server with hot reload
- `npm run build` - Build for production


### Frontend Development

The frontend development server automatically:
- Proxies `/api/*` and `/auth/*` requests to `http://localhost:8080`
- Provides hot module replacement (HMR) for instant updates
- Opens automatically in your browser

**Important**: Make sure the backend is running on port 8080 before starting the frontend.
npm run dec
## Project Structure

```
match-me/
├── backend/          # Go backend application
├── frontend/         # React + TypeScript frontend
├── scripts/          # Database seeding and migration scripts
├── Makefile          # Backend build commands
└── start.sh          # Script to start both servers
```

## Additional Commands

- `make test-auth` - Test authentication endpoints
- `make reset-db` - Reset development database (dev only)
- `make db-info` - Show database information (dev only)
- `make clean` - Clean up build artifacts

## API Endpoints

The backend provides RESTful API endpoints:

- `POST /auth/register` - User registration
- `POST /auth/login` - User login
- `POST /auth/logout` - User logout
- `GET /api/users/:id` - Get user information
- `GET /api/recommendations` - Get user recommendations
- `GET /api/connections` - Get user connections
- `GET /api/messages/chats` - Get chat list
- And more...

See `backend/routes/routes.go` for complete API documentation.
