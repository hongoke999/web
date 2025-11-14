# Match Me - Frontend

A React + TypeScript frontend for the Match Me recommendation platform.

## Features

- ✅ User authentication (Register, Login, Logout) with JWT
- ✅ Complete profile setup with bio, interests, hobbies, music, food preferences
- ✅ Location-based recommendations using browser geolocation API
- ✅ Recommendations system (up to 10 matches)
- ✅ Connection requests (send, accept, reject, disconnect)
- ✅ Real-time chat with WebSocket support
- ✅ Typing indicators
- ✅ Unread message notifications
- ✅ Responsive design for mobile and desktop
- ✅ Profile picture upload/removal

## Setup

1. Install dependencies:
```bash
npm install
```

2. Start the development server:
```bash
npm run dev
```

The frontend will run on `http://localhost:5173`

## Build

To build for production:
```bash
npm run build
```

## Requirements Met

- ✅ React with TypeScript
- ✅ JWT authentication
- ✅ Profile completion before recommendations
- ✅ At least 5 biographical data points
- ✅ Location-based filtering
- ✅ Recommendations (max 10)
- ✅ Connection management
- ✅ Real-time chat (WebSocket)
- ✅ Typing indicators
- ✅ Unread message notifications
- ✅ Responsive design
- ✅ All REST endpoints implemented
- ✅ Secure (no data leaks, proper authentication)

## API Integration

The frontend integrates with the backend API running on `http://localhost:8080`. All API calls are proxied through Vite's dev server.

## Project Structure

```
src/
  ├── components/     # Reusable components (Layout)
  ├── contexts/       # React contexts (AuthContext)
  ├── hooks/         # Custom hooks (useWebSocket)
  ├── pages/         # Page components
  ├── services/      # API service layer
  ├── styles/        # Global styles
  └── types/         # TypeScript type definitions
```

