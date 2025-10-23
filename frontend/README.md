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

- ✅ Complete React 18 application with TypeScript
- ✅ All screens from the original prototype:
  - Login/Register with authentication
  - Profile Setup and Management
  - Recommendations with proximity filtering
  - User Profile viewing
  - Connections management (incoming/outgoing requests)
  - Real-time chat interface
  - Settings and account management
  - Admin dashboard
- ✅ Comprehensive state management with React Context
- ✅ Responsive design matching the UI prototype
- ✅ Avatar upload functionality
- ✅ Proximity-based user filtering

## Project Structure

```
frontend/
├── src/
│   ├── components/
│   │   ├── common/           # Reusable components
│   │   │   ├── Button.tsx
│   │   │   ├── AvatarUpload.tsx
│   │   │   └── Toast.tsx
│   │   ├── Login.tsx
│   │   ├── Register.tsx
│   │   ├── ProfileSetup.tsx
│   │   ├── ProfileView.tsx
│   │   ├── ProfileEdit.tsx
│   │   ├── Recommendations.tsx
│   │   ├── UserProfile.tsx
│   │   ├── Connections.tsx
│   │   ├── ChatList.tsx
│   │   ├── Settings.tsx
│   │   ├── Admin.tsx
│   │   ├── Navigation.tsx
│   │   └── ProtectedRoute.tsx
│   ├── contexts/             # React contexts
│   │   ├── AuthContext.tsx
│   │   └── AppContext.tsx
│   ├── services/             # API services
│   │   └── api.ts
│   ├── types/                # TypeScript types
│   │   ├── auth.ts
│   │   └── app.ts
│   ├── styles/               # CSS styles
│   │   └── globals.css
│   ├── App.tsx               # Main app component
│   └── main.tsx              # Entry point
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