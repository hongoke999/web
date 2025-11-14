# Seed Users Information

The backend seed script creates test users that you can use to test the application.

## Login Credentials

All seeded users use the same password:
- **Password**: `password123`

## User Emails

Users are created with the following email pattern:
- `user1@example.com`
- `user2@example.com`
- `user3@example.com`
- ... and so on

## Running the Seed Script

To seed the database with test users:

```bash
cd backend/scripts/seed
go run main.go [number_of_users]
```

Example:
```bash
go run main.go 150
```

This will create 150 users with complete profiles, including:
- First and last names
- About me descriptions
- Interests, hobbies, music genres, food types
- Looking for preferences
- GPS coordinates for location-based matching
- All profiles are marked as complete

## Testing the Frontend

1. Start the backend server
2. Seed the database with users
3. Start the frontend: `npm run dev`
4. Login with any seeded user (e.g., `user1@example.com` / `password123`)
5. You should see recommendations based on your profile!

## Notes

- All seeded users have complete profiles
- They are distributed across different cities with GPS coordinates
- They have varied interests, hobbies, and preferences
- Perfect for testing the recommendation algorithm!

