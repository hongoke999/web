# MatchMe Deployment Guide

## Quick Start

The MatchMe backend is ready for deployment. The server is currently running on port 5000 with 150 test users in the database.

## Environment Variables

Ensure these environment variables are set:

```bash
DATABASE_URL=postgresql://postgres.qkkesygpephfgnojvicp:h1t3n-m1tsurug1-ryu@aws-1-eu-west-1.pooler.supabase.com:6543/postgres
SESSION_SECRET=<your-secret-key>
PORT=5000
```

## Running the Server

```bash
go run cmd/server/main.go
```

## Database Management

### Reset Database (Drop all tables)
This will drop all existing tables. Run the server afterward to recreate them with migrations.

```bash
# Not recommended - the database is already set up correctly
```

### Seed Test Data
Generate fictitious users for testing (default: 150 users):

```bash
go run scripts/seed.go 150
```

All seeded users have the password: `password123`

Example login:
- Email: `user1@example.com` to `user150@example.com`
- Password: `password123`

## Test the API

### Register a New User
```bash
curl -X POST http://localhost:5000/api/register \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"mypassword"}'
```

### Login
```bash
curl -X POST http://localhost:5000/api/login \
  -H "Content-Type: application/json" \
  -d '{"email":"user1@example.com","password":"password123"}'
```

### Get Recommendations (with token)
```bash
curl http://localhost:5000/api/recommendations \
  -H "Authorization: Bearer YOUR_JWT_TOKEN"
```

## Production Deployment

1. Set `SESSION_SECRET` to a strong random value
2. Update `DATABASE_URL` if using a different database
3. Consider enabling HTTPS/TLS
4. Set up monitoring and logging
5. Configure rate limiting if needed
6. Review and adjust CORS settings if restricting to specific origins

## API Documentation

See README.md for complete API endpoint documentation.

## Security Notes

- This API uses bearer token authentication (no cookies)
- CORS is configured to allow all origins (safe for bearer-token APIs)
- WebSocket connections are authenticated via JWT tokens
- Profile visibility strictly enforced based on connection status and recommendations
- All passwords are hashed with bcrypt

## Database Schema

Tables:
- `users`: User accounts and authentication
- `profiles`: User biographical data (interests, hobbies, music, food, location)
- `connections`: User relationships (pending, accepted, rejected)
- `messages`: Chat messages between connected users
- `dismissals`: Dismissed recommendations

## Performance Considerations

- Database has indexes on frequently queried columns
- WebSocket hub manages real-time connections efficiently
- Recommendation algorithm runs on-demand (consider caching for high traffic)
- Profile visibility checks may perform multiple queries (consider optimization if needed)

## Support

For questions or issues, please refer to README.md for detailed documentation.
