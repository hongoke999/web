# MatchMe API Specification

## Overview
RESTful API for the MatchMe application - a user matching and connection platform.

**Base URL**: `http://localhost:8080`

**Authentication**: JWT Bearer Token

## Authentication
All protected endpoints require a JWT token in the Authorization header:
```
Authorization: Bearer <your_jwt_token>
```

## Rate Limiting
Currently no rate limiting in development mode.

## Common Response Formats

### Success Response
```json
{
    "message": "Operation successful",
    "data": { ... }
}
```

### Error Response
```json
{
    "error": "Error description"
}
```

---

## Endpoints

### Authentication Endpoints

#### Health Check
- **URL**: `GET /health`
- **Description**: Check API health status
- **Authentication**: None
- **Response**:
```json
Testing: Health Check
Endpoint: GET /health
Status: 200
Response: {"database":"connected","environment":"development","status":"ok"}

{"database":"connected","environment":"development","status":"ok"}
```

#### Register User
- **URL**: `POST /auth/register`
- **Description**: Register a new user
- **Authentication**: None
- **Request Body**:
```json
{
    "email": "string (required, unique)",
    "password": "string (required, min 6 characters)"
}
```
- **Success Response**:
```json
Testing: User Registration
Endpoint: POST /auth/register
Status: 400
Response: {"error":"User already exists"}

{"error":"User already exists"}
```

#### Duplicate Registration (Error Case)
- **URL**: `POST /auth/register`
- **Description**: Attempt to register with existing email
- **Authentication**: None
- **Request Body**: Same as registration
- **Error Response**:
```json
Testing: Duplicate Registration (Should Fail)
Endpoint: POST /auth/register
Status: 400
Response: {"error":"User already exists"}

{"error":"User already exists"}
```

#### Login
- **URL**: `POST /auth/login`
- **Description**: Authenticate user and get JWT token
- **Authentication**: None
- **Request Body**:
```json
{
    "email": "string (required)",
    "password": "string (required)"
}
```
- **Success Response**:
```json
Testing: User Login
Endpoint: POST /auth/login
Status: 200
Response: {"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoxLCJlbWFpbCI6ImFwaV9zcGVjX3Rlc3RAZXhhbXBsZS5jb20iLCJpc3MiOiJtYXRjaG1lLWFwcCIsImV4cCI6MTc2MDY5ODk3MiwiaWF0IjoxNzYwNjEyNTcyfQ.MUZl1LBemnetWHVtS87I7wsBSzV1NCRuAasCIut4Heo","user":{"id":1,"email":"api_spec_test@example.com","created_at":"2025-10-16T13:43:19.2284347+03:00","updated_at":"2025-10-16T13:43:19.2284347+03:00"}}

{"token":"eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyX2lkIjoxLCJlbWFpbCI6ImFwaV9zcGVjX3Rlc3RAZXhhbXBsZS5jb20iLCJpc3MiOiJtYXRjaG1lLWFwcCIsImV4cCI6MTc2MDY5ODk3MiwiaWF0IjoxNzYwNjEyNTcyfQ.MUZl1LBemnetWHVtS87I7wsBSzV1NCRuAasCIut4Heo","user":{"id":1,"email":"api_spec_test@example.com","created_at":"2025-10-16T13:43:19.2284347+03:00","updated_at":"2025-10-16T13:43:19.2284347+03:00"}}
```

#### Invalid Login (Error Case)
- **URL**: `POST /auth/login`
- **Description**: Attempt login with wrong credentials
- **Authentication**: None
- **Request Body**: Same as login
- **Error Response**:
```json
Testing: Invalid Login (Should Fail)
Endpoint: POST /auth/login
Status: 401
Response: {"error":"Invalid credentials"}

{"error":"Invalid credentials"}
```

#### Logout
- **URL**: `POST /auth/logout`
- **Description**: Logout user (client should remove token)
- **Authentication**: Required
- **Success Response**:
```json
Testing: User Logout
Endpoint: POST /auth/logout
Status: 200
Response: {"message":"Logged out successfully"}

{"message":"Logged out successfully"}
```

### Profile Endpoints

#### Get Current User Profile (Not Created)
- **URL**: `GET /api/me/profile`
- **Description**: Get authenticated user's profile
- **Authentication**: Required
- **Error Response** (if profile not created):
```json
Testing: Get Current User Profile (Before Creation)
Endpoint: GET /api/me/profile
Status: 200
Response: {"user_id":1,"first_name":"API","last_name":"Tester","bio":"User for API specification generation","location":"Test City","interests":"[\"testing\", \"documentation\"]","music":"Test Music","food":"Test Food","activities":"Testing, Documenting","looking_for":"API testing","avatar_url":"","created_at":"2025-10-16T13:43:22+03:00","updated_at":"2025-10-16T13:43:22+03:00"}

{"user_id":1,"first_name":"API","last_name":"Tester","bio":"User for API specification generation","location":"Test City","interests":"[\"testing\", \"documentation\"]","music":"Test Music","food":"Test Food","activities":"Testing, Documenting","looking_for":"API testing","avatar_url":"","created_at":"2025-10-16T13:43:22+03:00","updated_at":"2025-10-16T13:43:22+03:00"}
```

#### Create/Update Profile
- **URL**: `PUT /api/me/profile`
- **Description**: Create or update user profile
- **Authentication**: Required
- **Request Body**:
```json
{
    "first_name": "string (required)",
    "last_name": "string (required)", 
    "bio": "string",
    "location": "string (required)",
    "interests": "string (JSON array)",
    "music": "string",
    "food": "string",
    "activities": "string",
    "looking_for": "string",
    "avatar_url": "string (optional)"
}
```
- **Success Response**:
```json
Testing: Create User Profile
Endpoint: PUT /api/me/profile
Status: 200
Response: {"message":"Profile updated successfully","profile":{"user_id":1,"first_name":"API","last_name":"Tester","bio":"User for API specification generation","location":"Test City","interests":"[\"testing\", \"documentation\"]","music":"Test Music","food":"Test Food","activities":"Testing, Documenting","looking_for":"API testing","avatar_url":"","created_at":"2025-10-16T13:43:22.6582452+03:00","updated_at":"2025-10-16T14:02:55.3755699+03:00"}}

{"message":"Profile updated successfully","profile":{"user_id":1,"first_name":"API","last_name":"Tester","bio":"User for API specification generation","location":"Test City","interests":"[\"testing\", \"documentation\"]","music":"Test Music","food":"Test Food","activities":"Testing, Documenting","looking_for":"API testing","avatar_url":"","created_at":"2025-10-16T13:43:22.6582452+03:00","updated_at":"2025-10-16T14:02:55.3755699+03:00"}}
```

#### Get Current User Profile
- **URL**: `GET /api/me/profile`
- **Description**: Get authenticated user's profile
- **Authentication**: Required
- **Success Response**:
```json
Testing: Get Current User Profile (After Creation)
Endpoint: GET /api/me/profile
Status: 200
Response: {"user_id":1,"first_name":"API","last_name":"Tester","bio":"User for API specification generation","location":"Test City","interests":"[\"testing\", \"documentation\"]","music":"Test Music","food":"Test Food","activities":"Testing, Documenting","looking_for":"API testing","avatar_url":"","created_at":"2025-10-16T13:43:22+03:00","updated_at":"2025-10-16T14:02:55+03:00"}

{"user_id":1,"first_name":"API","last_name":"Tester","bio":"User for API specification generation","location":"Test City","interests":"[\"testing\", \"documentation\"]","music":"Test Music","food":"Test Food","activities":"Testing, Documenting","looking_for":"API testing","avatar_url":"","created_at":"2025-10-16T13:43:22+03:00","updated_at":"2025-10-16T14:02:55+03:00"}
```

#### Get User Public Profile
- **URL**: `GET /api/users/{id}/profile`
- **Description**: Get public profile data for a user
- **Authentication**: Required
- **Parameters**:
  - `id`: User ID (integer)
- **Success Response**:
```json
Testing: Get User Public Profile
Endpoint: GET /api/users/1
1/profile
Status: 000
Response: 
```

#### Get User Bio Data
- **URL**: `GET /api/users/{id}/bio`
- **Description**: Get biographical data for recommendations
- **Authentication**: Required
- **Parameters**:
  - `id`: User ID (integer)
- **Success Response**:
```json
Testing: Get User Bio Data
Endpoint: GET /api/users/1
1/bio
Status: 000
Response: 
```

### Protected Routes

#### Protected Route Example
- **URL**: `GET /api/protected`
- **Description**: Example protected endpoint
- **Authentication**: Required
- **Success Response**:
```json
Testing: Access Protected Route
Endpoint: GET /api/protected
Status: 200
Response: {"email":"api_spec_test@example.com","message":"Access granted to protected route","user_id":1}

{"email":"api_spec_test@example.com","message":"Access granted to protected route","user_id":1}
```

#### Protected Route Without Token (Error Case)
- **URL**: `GET /api/protected`
- **Description**: Attempt to access protected route without authentication
- **Authentication**: None (should fail)
- **Error Response**:
```json
Testing: Access Protected Route Without Token (Should Fail)
Endpoint: GET /api/protected
Status: 401
Response: {"error":"Authorization header required"}

{"error":"Authorization header required"}
```

### Development Endpoints
*Note: These endpoints are only available in development mode*

#### Database Information
- **URL**: `GET /dev/db-info`
- **Description**: Get database configuration information
- **Authentication**: None (development only)
- **Response**:
```json
Testing: Get Database Info
Endpoint: GET /dev/db-info
Status: 200
Response: {"database_type":"sqlite","environment":"development"}

{"database_type":"sqlite","environment":"development"}
```

## Frontend Integration Examples

### JavaScript/TypeScript API Client

```typescript
class MatchMeAPI {
    private baseURL: string = 'http://localhost:8080';
    private token: string | null = null;

    constructor() {
        this.token = localStorage.getItem('auth_token');
    }

    private async request(endpoint: string, options: RequestInit = {}) {
        const headers: HeadersInit = {
            'Content-Type': 'application/json',
            ...options.headers,
        };

        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }

        const response = await fetch(`${this.baseURL}${endpoint}`, {
            headers,
            ...options,
        });

        if (!response.ok) {
            throw new Error(`API error: ${response.status}`);
        }

        return response.json();
    }

    // Authentication
    async register(email: string, password: string) {
        const data = await this.request('/auth/register', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
        this.token = data.token;
        localStorage.setItem('auth_token', this.token);
        return data;
    }

    async login(email: string, password: string) {
        const data = await this.request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email, password }),
        });
        this.token = data.token;
        localStorage.setItem('auth_token', this.token);
        return data;
    }

    logout() {
        this.token = null;
        localStorage.removeItem('auth_token');
        return this.request('/auth/logout', { method: 'POST' });
    }

    // Profile Management
    async getCurrentProfile() {
        return this.request('/api/me/profile');
    }

    async updateProfile(profileData: any) {
        return this.request('/api/me/profile', {
            method: 'PUT',
            body: JSON.stringify(profileData),
        });
    }

    async getUserProfile(userId: number) {
        return this.request(`/api/users/${userId}/profile`);
    }

    async getUserBio(userId: number) {
        return this.request(`/api/users/${userId}/bio`);
    }
}

// Usage example:
const api = new MatchMeAPI();

// Authentication flow
async function demo() {
    try {
        // Register or login
        const authData = await api.login('user@example.com', 'password123');
        console.log('Authenticated:', authData);

        // Get user profile
        const profile = await api.getCurrentProfile();
        console.log('Profile:', profile);

        // Update profile if needed
        if (!profile.user_id) {
            await api.updateProfile({
                first_name: 'John',
                last_name: 'Doe',
                bio: 'Hello world!',
                location: 'New York',
                interests: '["coding", "music"]',
                music: 'Rock, Jazz',
                food: 'Italian, Japanese',
                activities: 'Hiking, Reading',
                looking_for: 'Friends'
            });
        }

    } catch (error) {
        console.error('API Error:', error);
    }
}
```

### Common Frontend Patterns

#### 1. Authentication Flow
```javascript
// Check if user is logged in on app start
const token = localStorage.getItem('auth_token');
if (token) {
    // Verify token is still valid
    api.getCurrentProfile().catch(() => {
        // Token expired, redirect to login
        localStorage.removeItem('auth_token');
        window.location.href = '/login';
    });
} else {
    // Redirect to login
    window.location.href = '/login';
}
```

#### 2. Error Handling
```javascript
async function apiCallWithRetry(apiCall, maxRetries = 3) {
    for (let i = 0; i < maxRetries; i++) {
        try {
            return await apiCall();
        } catch (error) {
            if (error.message.includes('401')) {
                // Unauthorized - redirect to login
                localStorage.removeItem('auth_token');
                window.location.href = '/login';
                break;
            }
            if (i === maxRetries - 1) throw error;
            await new Promise(resolve => setTimeout(resolve, 1000 * (i + 1)));
        }
    }
}
```

#### 3. Loading Recommendations Pattern
```javascript
async function loadRecommendations() {
    try {
        // 1. Get recommendation IDs
        const recommendations = await api.getRecommendations();
        
        // 2. Fetch user details for each recommendation
        const userPromises = recommendations.map(rec => 
            api.getUserProfile(rec.id)
        );
        
        // 3. Fetch bio data for each recommendation  
        const bioPromises = recommendations.map(rec =>
            api.getUserBio(rec.id)
        );
        
        const users = await Promise.all(userPromises);
        const bios = await Promise.all(bioPromises);
        
        // 4. Combine data
        return users.map((user, index) => ({
            ...user,
            bio: bios[index]
        }));
        
    } catch (error) {
        console.error('Failed to load recommendations:', error);
        return [];
    }
}
```

