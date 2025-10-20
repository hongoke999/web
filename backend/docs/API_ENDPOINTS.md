markdown

# Match-Me API Documentation

## Base URL

http://localhost:8080
text

## Authentication

All endpoints except `/auth/register`, `/auth/login`, and `/health` require authentication via JWT token.

### Headers

Authorization: Bearer <jwt_token>
Content-Type: application/json
text

## Rate Limiting

- **General endpoints**: 10 requests per minute
- **Chat endpoints**: 60 requests per minute
- **Authentication endpoints**: 5 requests per minute per IP

## Endpoints

### Authentication

#### Register User

````http
POST /auth/register

Request Body:
json

{
  "email": "user@example.com",
  "password": "securepassword",
  "firstName": "John",
  "lastName": "Doe",
  "dateOfBirth": "1990-01-01",
  "gender": "male",
  "interests": ["hiking", "reading", "music"]
}

Login
http

POST /auth/login

Request Body:
json

{
  "email": "user@example.com",
  "password": "securepassword"
}

Profile Management
Get Profile
http

GET /profile

Update Profile
http

PUT /profile

Request Body:
json

{
  "firstName": "John",
  "lastName": "Doe",
  "bio": "Software developer who loves hiking",
  "interests": ["programming", "hiking", "photography"]
}

Connections & Matching
Get Recommendations
http

GET /recommendations

Get Connections
http

GET /connections

Accept Connection
http

POST /connections/:id/accept

Get Matches
http

GET /connections/matches

Chat & Messaging
Get User Chats
http

GET /chats

Get Chat Messages
http

GET /chats/:chat_id/messages?page=1&limit=20

Send Message
http

POST /chats/messages

Request Body:
json

{
  "receiver_id": 123,
  "content": "Hello! How are you?"
}

Mark Message as Read
http

PUT /chats/messages/:id/read

Get Unread Count
http

GET /chats/unread-count

Send Typing Indicator
http

POST /chats/typing

Request Body:
json

{
  "chat_id": "user1_user2",
  "typing": true
}

Real-time WebSocket
Connect to WebSocket
http

GET /ws

WebSocket Events:

    message: Send/receive chat messages

    typing_start: User started typing

    typing_stop: User stopped typing

    user_online: User came online

    user_offline: User went offline

    message_read: Message was read

Health Checks
Application Health
http

GET /health

Readiness Check
http

GET /ready

Liveness Check
http

GET /live

WebSocket Health
http

GET /ws-health

Error Responses

All error responses follow this format:
json

{
  "error": "Error message describing what went wrong"
}

Common HTTP Status Codes:

    200: Success

    201: Created

    400: Bad Request

    401: Unauthorized

    403: Forbidden

    404: Not Found

    429: Rate Limit Exceeded

    500: Internal Server Error

WebSocket Message Format
json

{
  "type": "message",
  "chat_id": "user1_user2",
  "user_id": 123,
  "data": {
    "content": "Hello!",
    "timestamp": "2023-10-05T10:30:00Z"
  }
}

Testing

Run the test suite:
bash

cd backend
go test ./tests/... -v

Run specific test:
bash

go test ./tests/chat_test.go -v
go test ./tests/websocket_test.go -v

Deployment
Environment Variables
bash

DATABASE_URL=postgres://user:pass@localhost:5432/matchme
JWT_SECRET=your-secret-key
ENVIRONMENT=production
PORT=8080
REDIS_URL=redis://localhost:6379
RATE_LIMIT_RPS=10
RATE_LIMIT_BURST=20

text


### 8. Run the tests

To execute the comprehensive test suite:

```bash
cd backend
go test ./tests/... -v
````
