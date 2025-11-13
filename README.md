# MatchMe - Connection Recommendation Platform

A full-stack recommendation application that connects users based on their profile information, interests, and preferences.

## Features

- **User Authentication**: Secure registration and login with bcrypt password hashing and JWT session management
- **Profile Management**: Complete user profiles with 5+ biographical data points
- **Smart Recommendations**: Algorithm-based matching with scoring system
- **Connections**: Send, accept, reject connection requests
- **Real-time Chat**: WebSocket-based instant messaging between connected users
- **Privacy Controls**: Profiles only visible to recommended, requested, or connected users

## Technical Stack

- **Backend**: Go 1.24
- **Database**: PostgreSQL (Supabase)
- **Real-time**: WebSocket (gorilla/websocket)
- **Authentication**: JWT with bcrypt password hashing

## Setup

### Prerequisites

- Go 1.24+
- PostgreSQL database (Supabase connection provided)

### Installation

1. Copy the environment file and configure it:
```bash
cp .env.example .env
# Edit .env with your actual values

2. Install dependencies:
```bash
go mod download
```

3. Run the server:
```bash
go run cmd/server/main.go
```

### Seed Database

Generate fictitious users for testing:

```bash
go run scripts/seed.go 150
```

This will create 150 users with complete profiles. All users have the password: `password123`

## API Endpoints

### Authentication
- `POST /api/register` - Register new user
- `POST /api/login` - Login user
- `POST /api/logout` - Logout user

### Profile
- `GET /api/me` - Get current user info
- `GET /api/me/profile` - Get current user profile
- `GET /api/me/bio` - Get current user bio
- `PUT /api/profile` - Update profile
- `POST /api/profile/picture` - Upload profile picture
- `DELETE /api/profile/picture` - Delete profile picture

### Users (requires authentication)
- `GET /api/users/{id}` - Get user basic info
- `GET /api/users/{id}/profile` - Get user profile
- `GET /api/users/{id}/bio` - Get user bio

### Recommendations
- `GET /api/recommendations` - Get up to 10 recommendations
- `POST /api/recommendations/{id}/dismiss` - Dismiss a recommendation

### Connections
- `GET /api/connections` - Get list of connected user IDs
- `GET /api/connections/requests` - Get incoming connection requests
- `POST /api/connections/request/{id}` - Send connection request
- `POST /api/connections/accept/{id}` - Accept connection request
- `POST /api/connections/reject/{id}` - Reject connection request
- `DELETE /api/connections/disconnect/{id}` - Disconnect from user

### Chat
- `GET /api/chats` - Get all chats with preview
- `GET /api/chats/{id}/messages?page=1&limit=50` - Get chat messages (paginated)
- `POST /api/chats/{id}/read` - Mark messages as read
- `WS /api/ws` - WebSocket connection for real-time chat

## WebSocket Messages

### Send Message
```json
{
  "type": "chat_message",
  "payload": {
    "receiver_id": "user-uuid",
    "content": "Hello!"
  }
}
```

### Typing Indicator
```json
{
  "type": "typing",
  "payload": {
    "receiver_id": "user-uuid",
    "is_typing": true
  }
}
```

## Recommendation Algorithm

The matching algorithm scores users based on:
- **Interests** (30% weight): Shared interests
- **Hobbies** (30% weight): Common hobbies
- **Music Genres** (20% weight): Similar music taste
- **Food Types** (10% weight): Food preferences
- **Looking For** (10% weight): Matching connection goals

Minimum score threshold: 0.2 (20% compatibility)

## Profile Biographical Data Points

1. **Interests**: Reading, writing, photography, etc.
2. **Hobbies**: Gaming, hiking, cooking, etc.
3. **Music Genres**: Rock, pop, jazz, etc.
4. **Food Types**: Italian, Chinese, Mexican, etc.
5. **Location**: City-based filtering
6. **Looking For**: Friendship, romance, networking, etc.

## Security

- Passwords hashed with bcrypt (salt included by default)
- JWT tokens for session management (bearer token authentication - no cookies)
- Profile privacy controls
- Email addresses never exposed to other users
- Authorization checks on all protected endpoints
- WebSocket connections authenticated via JWT bearer tokens
- CORS configured to allow any origin (safe for bearer-token-only APIs)

### Security Model

This API uses **bearer token authentication** (JWT in Authorization header) and does NOT use cookies or other credential-based authentication. This means:
- CORS `Access-Control-Allow-Origin: *` is safe because there are no ambient credentials
- WebSocket connections are secured by requiring valid JWT tokens, not origin validation
- Clients must explicitly send the JWT token with each request
- No risk of CSRF attacks as there are no cookies

## Database Schema

- `users`: User accounts and authentication
- `profiles`: User biographical data and preferences
- `connections`: User relationships (pending, accepted, rejected)
- `messages`: Chat messages
- `dismissals`: Dismissed recommendations
