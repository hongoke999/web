# Match-Me Frontend

React + TypeScript frontend for the Match-Me application.

## Setup Instructions

### Prerequisites
- Node.js 18+ 
- npm or yarn
- Backend server running on port 8080

### Installation

1. Install dependencies:
```bash
cd match-me/frontend
npm install
```

2. Start the development server:
```bash
npm run dev
```

3. Open your browser to `http://localhost:5173`

### Building for Production

```bash
npm run build
```

## Features Implemented

- ✅ React 18 with TypeScript
- ✅ React Router for navigation
- ✅ Authentication context with JWT
- ✅ Login/Register components with form validation
- ✅ Protected routes
- ✅ Responsive design matching the UI prototype
- ✅ Axios API client with interceptors
- ✅ Error handling and loading states

## Project Structure

```
frontend/
├── src/
│   ├── components/         # React components
│   │   ├── common/        # Reusable components
│   │   ├── Login.tsx      # Login form
│   │   ├── Register.tsx   # Registration form
│   │   └── ProtectedRoute.tsx
│   ├── contexts/          # React contexts
│   │   └── AuthContext.tsx
│   ├── services/          # API services
│   │   └── api.ts
│   ├── types/             # TypeScript types
│   │   └── auth.ts
│   ├── styles/            # CSS styles
│   │   └── globals.css
│   ├── App.tsx            # Main app component
│   └── main.tsx           # Entry point
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## API Integration

The frontend integrates with the Go backend running on `http://localhost:8080`:

- `POST /auth/register` - User registration
- `POST /auth/login` - User login
- `POST /auth/logout` - User logout
- `GET /api/protected` - Protected route test

## Development

The development server includes a proxy to the backend API, so API calls to `/api/*` and `/auth/*` are automatically forwarded to `http://localhost:8080`.