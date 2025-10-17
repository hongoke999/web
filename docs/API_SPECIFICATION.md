# MatchMe API Specification

**Generated**: 2025-10-17 12:56:36  
**Base URL**: http://localhost:8080  
**Environment**: Development

## 📋 Overview
RESTful API for the MatchMe application - a user matching and connection platform.

## 🔐 Authentication
Uses JWT Bearer Token authentication. Include the token in the Authorization header:
```
Authorization: Bearer <your_jwt_token>
```

## 📊 Rate Limiting
Currently no rate limiting in development mode.

---

## 🚀 API Endpoints

## 🩺 Health & Status


### **GET /health**
**Description**: Check API health status  
**Authentication**: No

**Response**:
```json
{
  "status": "ok",
  "environment": "development",
  "database": "connected"
}
```

## 🔐 Authentication


### **POST /auth/register**
**Description**: Register a new user  
**Authentication**: No

**Request Body**:
```json
{"email":"user@example.com","password":"password123"}
```

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "email": "user@example.com",
      "created_at": "2024-01-01T00:00:00Z",
      "updated_at": "2024-01-01T00:00:00Z"
    }
  }
}
```


### **POST /auth/login**
**Description**: Authenticate user and get JWT token  
**Authentication**: No

**Request Body**:
```json
{"email":"user@example.com","password":"password123"}
```

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "user": {
      "id": 1,
      "email": "user@example.com",
      "created_at": "2024-01-01T00:00:00Z",
      "updated_at": "2024-01-01T00:00:00Z"
    }
  }
}
```


### **POST /auth/logout**
**Description**: Logout user (client should remove token)  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "message": "Logged out successfully"
  }
}
```

## 👤 Profile Management


### **GET /api/me/profile**
**Description**: Get authenticated user's complete profile  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "user_id": 1,
    "first_name": "John",
    "last_name": "Doe",
    "bio": "Love hiking and outdoor activities",
    "location": "New York, NY",
    "interests": "{\"hobbies\":[\"hiking\",\"reading\"],\"music_genres\":[\"rock\",\"jazz\"]}",
    "music": "Rock, Jazz, Classical",
    "food": "Italian, Mexican, Japanese",
    "activities": "Hiking, Yoga, Reading",
    "looking_for": "[\"friendship\",\"hiking_partner\"]",
    "avatar_url": "/uploads/avatars/1-1234567890.jpg",
    "created_at": "2024-01-01T00:00:00Z",
    "updated_at": "2024-01-01T00:00:00Z"
  }
}
```


### **PUT /api/me/profile**
**Description**: Create or update user profile (requires minimum 5 biographical data points)  
**Authentication**: Yes

**Request Body**:
```json
{
  "first_name": "John",
  "last_name": "Doe",
  "bio": "Love hiking and outdoor activities",
  "location": "New York, NY",
  "interests": "{\"hobbies\":[\"hiking\",\"reading\"],\"music_genres\":[\"rock\",\"jazz\"]}",
  "music": "Rock, Jazz, Classical",
  "food": "Italian, Mexican, Japanese",
  "activities": "Hiking, Yoga, Reading",
  "looking_for": "[\"friendship\",\"hiking_partner\"]"
}
```

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "message": "Profile created successfully",
    "profile": {
      "user_id": 1,
      "first_name": "John",
      "last_name": "Doe",
      "bio": "Love hiking and outdoor activities",
      "location": "New York, NY",
      "interests": "{\"hobbies\":[\"hiking\",\"reading\"],\"music_genres\":[\"rock\",\"jazz\"]}",
      "music": "Rock, Jazz, Classical",
      "food": "Italian, Mexican, Japanese",
      "activities": "Hiking, Yoga, Reading",
      "looking_for": "[\"friendship\",\"hiking_partner\"]",
      "avatar_url": "/uploads/avatars/1-1234567890.jpg",
      "created_at": "2024-01-01T00:00:00Z",
      "updated_at": "2024-01-01T00:00:00Z"
    }
  }
}
```

## 👥 User Data (Multiple Call Pattern)


### **GET /api/me**
**Description**: Shortcut to /users/{id} for authenticated user  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "id": 1,
    "first_name": "John",
    "last_name": "Doe",
    "avatar_url": "/uploads/avatars/1-1234567890.jpg"
  }
}
```


### **GET /api/me/bio**
**Description**: Shortcut to /users/{id}/bio for authenticated user  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "user_id": 1,
    "interests": "{\"hobbies\":[\"hiking\",\"reading\"],\"music_genres\":[\"rock\",\"jazz\"]}",
    "music": "Rock, Jazz, Classical",
    "food": "Italian, Mexican, Japanese",
    "activities": "Hiking, Yoga, Reading",
    "looking_for": "[\"friendship\",\"hiking_partner\"]",
    "location": "New York, NY"
  }
}
```


### **GET /api/users/{id}**
**Description**: Get user's basic information (name and avatar only)  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "id": 1,
    "first_name": "John",
    "last_name": "Doe",
    "avatar_url": "/uploads/avatars/1-1234567890.jpg"
  }
}
```


### **GET /api/users/{id}/profile**
**Description**: Get user's public profile information  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "id": 1,
    "first_name": "John",
    "last_name": "Doe",
    "bio": "Love hiking and outdoor activities",
    "location": "New York, NY",
    "avatar_url": "/uploads/avatars/1-1234567890.jpg",
    "created_at": "2024-01-01T00:00:00Z"
  }
}
```


### **GET /api/users/{id}/bio**
**Description**: Get user's biographical data for matching algorithms  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "user_id": 1,
    "interests": "{\"hobbies\":[\"hiking\",\"reading\"],\"music_genres\":[\"rock\",\"jazz\"]}",
    "music": "Rock, Jazz, Classical",
    "food": "Italian, Mexican, Japanese",
    "activities": "Hiking, Yoga, Reading",
    "looking_for": "[\"friendship\",\"hiking_partner\"]",
    "location": "New York, NY"
  }
}
```

## 💫 Recommendations


### **GET /api/recommendations**
**Description**: Get list of recommended user IDs (max 10)  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "user_ids": [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
  }
}
```


### **POST /api/recommendations/{id}/dismiss**
**Description**: Dismiss a recommendation so it doesn't appear again  
**Authentication**: Yes

**Request Body**:
```json
{"reason":"not_interested"}
```

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "message": "Recommendation dismissed",
    "reason": "not_interested"
  }
}
```

## 🔗 Connections


### **GET /api/connections**
**Description**: Get list of connected user IDs  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "user_ids": [2, 5, 8]
  }
}
```


### **GET /api/connections/pending/incoming**
**Description**: Get incoming connection requests  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "user_ids": [3, 7]
  }
}
```


### **GET /api/connections/pending/outgoing**
**Description**: Get outgoing connection requests  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "user_ids": [3, 7]
  }
}
```


### **POST /api/connections/request**
**Description**: Send connection request to another user  
**Authentication**: Yes

**Request Body**:
```json
{"target_user_id":2}
```

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "message": "Connection request sent",
    "connection": {
      "id": 1,
      "user_id": 1,
      "target_user_id": 2,
      "status": "pending",
      "created_at": "2024-01-01T00:00:00Z",
      "updated_at": "2024-01-01T00:00:00Z"
    }
  }
}
```


### **POST /api/connections/{id}/accept**
**Description**: Accept an incoming connection request  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "message": "Connection accepted",
    "connection": {
      "id": 1,
      "user_id": 2,
      "target_user_id": 1,
      "status": "accepted",
      "created_at": "2024-01-01T00:00:00Z",
      "updated_at": "2024-01-01T00:00:00Z"
    }
  }
}
```


### **POST /api/connections/{id}/decline**
**Description**: Decline an incoming connection request  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "message": "Connection accepted",
    "connection": {
      "id": 1,
      "user_id": 2,
      "target_user_id": 1,
      "status": "accepted",
      "created_at": "2024-01-01T00:00:00Z",
      "updated_at": "2024-01-01T00:00:00Z"
    }
  }
}
```


### **POST /api/connections/{id}/disconnect**
**Description**: Remove an accepted connection  
**Authentication**: Yes

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "message": "Disconnected successfully"
  }
}
```

## 🛠 Development Endpoints
*Available only in development environment*


### **GET /dev/db-info**
**Description**: Get database configuration information  
**Authentication**: No

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "database_type": "sqlite",
    "database_path": "/path/to/data/matchme.db",
    "environment": "development"
  }
}
```


### **POST /dev/reset-db**
**Description**: Reset database to initial state  
**Authentication**: No

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "message": "Database reset successfully"
  }
}
```


### **POST /dev/seed-data**
**Description**: Seed database with test users (100+)  
**Authentication**: No

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "message": "Test data seeded successfully",
    "users_created": 3
  }
}
```


### **POST /dev/test-matching**
**Description**: Test the matching algorithm between two profiles  
**Authentication**: No

**Request Body**:
```json
{"user1_profile":{...},"user2_profile":{...}}
```

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "score": 75,
    "should_match": true,
    "explanation": "Match Analysis:\\n✓ Location compatibility: Good\\n✓ Interest compatibility: Moderate"
  }
}
```

## 📁 File Upload


### **POST /api/me/avatar**
**Description**: Upload user avatar image  
**Authentication**: Yes

**Request Body**:
```json
multipart/form-data
```

**Response**:
```json
{
  "message": "Operation successful",
  "data": {
    "url": "/uploads/avatars/1-1234567890.jpg"
  }
}
```


### **GET /uploads/avatars/{filename}**
**Description**: Serve uploaded avatar images  
**Authentication**: No

**Response**:
```json
Binary image data
```

---

## 💡 API Usage Examples (Vanilla JavaScript)

### Basic API Client
```javascript
class MatchMeAPI {
    constructor(baseURL = 'http://localhost:8080') {
        this.baseURL = baseURL;
        this.token = localStorage.getItem('matchme_token');
    }

    // Generic request method
    async request(endpoint, options = {}) {
        const url = `${this.baseURL}${endpoint}`;
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };

        // Add authorization header if token exists
        if (this.token) {
            headers['Authorization'] = `Bearer ${this.token}`;
        }

        const config = {
            method: options.method || 'GET',
            headers: headers,
            ...options
        };

        if (options.body) {
            config.body = JSON.stringify(options.body);
        }

        try {
            const response = await fetch(url, config);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || `HTTP ${response.status}`);
            }

            return data;
        } catch (error) {
            console.error('API Request failed:', error);
            throw error;
        }
    }

    // Authentication methods
    async register(email, password) {
        const data = await this.request('/auth/register', {
            method: 'POST',
            body: { email, password }
        });
        
        this.token = data.data.token;
        localStorage.setItem('matchme_token', this.token);
        return data;
    }

    async login(email, password) {
        const data = await this.request('/auth/login', {
            method: 'POST',
            body: { email, password }
        });
        
        this.token = data.data.token;
        localStorage.setItem('matchme_token', this.token);
        return data;
    }

    async logout() {
        const data = await this.request('/auth/logout', {
            method: 'POST'
        });
        
        this.token = null;
        localStorage.removeItem('matchme_token');
        return data;
    }

    // Profile methods
    async getCurrentProfile() {
        return this.request('/api/me/profile');
    }

    async updateProfile(profileData) {
        return this.request('/api/me/profile', {
            method: 'PUT',
            body: profileData
        });
    }

    async uploadAvatar(file) {
        const formData = new FormData();
        formData.append('avatar', file);

        const response = await fetch(`${this.baseURL}/api/me/avatar`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${this.token}`
            },
            body: formData
        });

        return response.json();
    }

    // User data methods
    async getCurrentUser() {
        return this.request('/api/me');
    }

    async getCurrentUserBio() {
        return this.request('/api/me/bio');
    }

    async getUserBasicInfo(userId) {
        return this.request(`/api/users/${userId}`);
    }

    async getUserProfile(userId) {
        return this.request(`/api/users/${userId}/profile`);
    }

    async getUserBio(userId) {
        return this.request(`/api/users/${userId}/bio`);
    }

    // Recommendations methods
    async getRecommendations() {
        return this.request('/api/recommendations');
    }

    async dismissRecommendation(userId, reason = 'not_interested') {
        return this.request(`/api/recommendations/${userId}/dismiss`, {
            method: 'POST',
            body: { reason }
        });
    }

    // Connections methods
    async getConnections() {
        return this.request('/api/connections');
    }

    async getPendingIncoming() {
        return this.request('/api/connections/pending/incoming');
    }

    async getPendingOutgoing() {
        return this.request('/api/connections/pending/outgoing');
    }

    async sendConnectionRequest(targetUserId) {
        return this.request('/api/connections/request', {
            method: 'POST',
            body: { target_user_id: targetUserId }
        });
    }

    async acceptConnection(connectionId) {
        return this.request(`/api/connections/${connectionId}/accept`, {
            method: 'POST'
        });
    }

    async declineConnection(connectionId) {
        return this.request(`/api/connections/${connectionId}/decline`, {
            method: 'POST'
        });
    }

    async disconnect(connectionId) {
        return this.request(`/api/connections/${connectionId}/disconnect`, {
            method: 'POST'
        });
    }
}
```

### Quick Start Example
```html
<!DOCTYPE html>
<html>
<head>
    <title>MatchMe Demo</title>
    <style>
        .user-card { border: 1px solid #ccc; padding: 15px; margin: 10px; border-radius: 8px; }
        .loading { color: #666; font-style: italic; }
        .error { color: red; }
        .success { color: green; }
        .notification {
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px;
            border-radius: 5px;
            color: white;
            z-index: 1000;
        }
        .notification.error { background: #f44336; }
        .notification.success { background: #4caf50; }
        .notification.info { background: #2196f3; }
    </style>
</head>
<body>
    <div id="app">
        <h1>MatchMe Demo</h1>
        <div id="recommendations-container"></div>
        <div id="notifications"></div>
    </div>

    <script>
        // Include the MatchMeAPI class here
        
        const api = new MatchMeAPI();
        
        // Quick demo
        async function quickDemo() {
            try {
                // Login (use your test credentials)
                await api.login('test@example.com', 'password123');
                
                // Load and display recommendations
                const recommendations = await api.getRecommendations();
                console.log('Recommendations:', recommendations);
                
            } catch (error) {
                console.error('Demo failed:', error);
            }
        }
        
        // Start the demo when page loads
        window.addEventListener('DOMContentLoaded', quickDemo);
    </script>
</body>
</html>
```

---

## 🚨 Error Handling
### Common HTTP Status Codes
- `200 OK` - Request successful
- `201 Created` - Resource created successfully
- `400 Bad Request` - Invalid request data
- `401 Unauthorized` - Authentication required or invalid
- `403 Forbidden` - Profile not complete or insufficient permissions
- `404 Not Found` - Resource not found or no permission to view
- `409 Conflict` - Resource already exists
- `500 Internal Server Error` - Server error

### Error Response Format
```json
{
    "error": "Error description message"
}
```

---

## 🔒 Security Notes

- Email addresses are private and never returned in user endpoints
- Profile visibility restricted to recommended/connected users only
- All passwords hashed with bcrypt + salt
- JWT tokens expire after 24 hours
- File uploads restricted to images with size limits

---
*Documentation generated automatically on 2025-10-17 12:56:36*
