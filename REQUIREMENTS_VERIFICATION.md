# Requirements Verification Checklist

## Mandatory Requirements ✅

### Registration & Authentication
- ✅ **Register with email and password** - Implemented with bcrypt hashing
- ✅ **User can log out** - Logout available from any page
- ✅ **Works with single user** - Application supports single user operation

### Matching Algorithm
- ✅ **Refuses poor matches** - Match score threshold of 0.2 (20%), filters out weak matches
- ✅ **Recommends good matches** - Prioritized by match score (interests 30%, hobbies 30%, music 20%, food 10%, looking_for 10%)
- ✅ **Matches behave according to described logic** - Score-based algorithm with proximity filtering

### Profile Requirements
- ✅ **No recommendations until profile complete** - Backend enforces `is_complete = true` check
- ✅ **Minimum 5 biographical points** - Backend counts: first_name, last_name, location, about_me, interests, hobbies, music_genres, food_types, looking_for
- ✅ **Can change biographical data** - PUT `/api/profile` endpoint allows updates
- ✅ **Can specify preference for target biographical data points** - `looking_for` field used in matching algorithm (10% weight)
- ✅ **Profile picture can be set** - POST `/api/profile/picture` endpoint
- ✅ **Profile picture can be removed** - DELETE `/api/profile/picture` endpoint
- ✅ **Email not shown except to owner** - Email never returned in API responses
- ✅ **Email not returned in API calls** - UserResponse model excludes email field

### Location Requirements
- ✅ **Can specify location/preferred distance** - Browser geolocation API + `max_radius_km` field
- ✅ **Only sees recommendations from location** - PostGIS `earth_distance` filtering enforces proximity

### Recommendations
- ✅ **Max 10 recommendations** - Backend limits to 10 results
- ✅ **Recommendations prioritized** - Sorted by match score (descending), then distance (ascending)
- ✅ **Can dismiss recommendation** - POST `/api/recommendations/{id}/dismiss` endpoint
- ✅ **Dismissed not shown again** - Dismissals table prevents re-recommendation

### Connections
- ✅ **Connection requests can be sent** - POST `/api/connections/{id}/request` endpoint
- ✅ **Incoming requests can be rejected** - POST `/api/connections/{id}/reject` endpoint
- ✅ **Incoming requests can be accepted** - POST `/api/connections/{id}/accept` endpoint
- ✅ **Can disconnect** - DELETE `/api/connections/{id}` endpoint

### Profile Visibility
- ✅ **Users only see profiles when allowed** - `canViewProfile()` enforces:
  - They are recommended
  - There is an outstanding connection request
  - They are connected
- ✅ **Returns 404 when not found/not allowed** - HTTP 404 for unauthorized access

### Chat Requirements
- ✅ **Chat only between connected profiles** - `GetChatMessages` checks connection status
- ✅ **Chats ordered by most recent** - ORDER BY `last_message_at DESC`
- ✅ **Messages have date/time** - `created_at` timestamp displayed
- ✅ **Chat history from profile** - Link to messages from user profile
- ✅ **Both see same history** - Single messages table, both users query same data
- ✅ **Chat history paginated** - `/api/chats/{id}/messages?page=1&limit=50` endpoint
- ✅ **Real-time chat** - WebSocket implementation (no polling)
- ✅ **Unread message icon** - `unread_count` field in chat previews
- ✅ **No polling** - WebSocket for real-time updates

### API Endpoints
- ✅ **Recommendations returns only ids** - `{ids: string[]}` response
- ✅ **Connections returns only ids** - `{ids: string[]}` response
- ✅ **Users endpoint returns name and profile link** - `{id, username, profile_picture}`
- ✅ **Profile endpoint returns about me** - `{id, username, first_name, last_name, about_me, latitude, longitude}`
- ✅ **Bio endpoint returns biographical data** - `{id, interests, hobbies, music_genres, food_types, looking_for, latitude, longitude, max_radius_km}`
- ✅ **All responses include id** - All user-related endpoints return `id` field
- ✅ **/me endpoints shortcut correctly** - `/me`, `/me/profile`, `/me/bio` map to authenticated user
- ✅ **404 when not found/not allowed** - HTTP 404 for unauthorized or missing profiles

### Technical Requirements
- ✅ **React with TypeScript** - Frontend built with React + TypeScript
- ✅ **PostgreSQL database** - Primary database with PostGIS extension
- ✅ **Secure application** - JWT authentication, proper authorization checks
- ✅ **Responsive design** - Mobile and desktop support
- ✅ **Seed script (100+ users)** - `go run backend/scripts/seed/main.go 150` generates 150 users

## Extra Requirements ✅

- ✅ **Excellent UX** - Clean, modern UI with good usability
- ✅ **Online/offline indicator** - Shown on profile and chat views
- ✅ **Typing indicator** - Real-time typing status in chat
- ✅ **Exceptional recommendation algorithm** - Multi-factor scoring with proximity filtering
- ✅ **Proximity-based location** - PostGIS `earth_distance` with user-specified radius

## Matching Algorithm Details

The recommendation algorithm uses a weighted scoring system:

1. **Interests overlap**: 30% weight
2. **Hobbies overlap**: 30% weight
3. **Music genres overlap**: 20% weight
4. **Food types overlap**: 10% weight
5. **Looking for overlap**: 10% weight

**Overlap calculation**: Uses Jaccard similarity (intersection / union)

**Threshold**: Minimum score of 0.2 (20%) to be recommended

**Additional filters**:
- Both users must have complete profiles
- Must be within both users' `max_radius_km` preferences
- No existing connection (pending or accepted)
- Not previously dismissed
- Must have location data (latitude/longitude)

**Sorting**: By match score (descending), then by distance (ascending)

## Testing Recommendations

To verify poor matches are refused:
1. Create User A with interests: ["coding", "technology"]
2. Create User B with interests: ["cooking", "gardening"], hobbies: ["knitting"], music: ["classical"]
3. Verify they are NOT recommended to each other (score < 0.2)

To verify good matches are recommended:
1. Create User A with interests: ["music", "concerts"], hobbies: ["guitar"], music_genres: ["rock"]
2. Create User B with interests: ["music", "concerts"], hobbies: ["guitar"], music_genres: ["rock"]
3. Verify they ARE recommended to each other (score >= 0.2)

