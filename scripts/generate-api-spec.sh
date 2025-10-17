#!/bin/bash

# MatchMe API Specification Generator (jq-free version)
# Automatically generates comprehensive API documentation

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Configuration
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(dirname "$SCRIPT_DIR")"
OUTPUT_DIR="$PROJECT_ROOT/docs"
API_BASE_URL="http://localhost:8080"
TIMESTAMP=$(date +"%Y-%m-%d %H:%M:%S")

echo -e "${BLUE}"
echo "╔════════════════════════════════════════════════╗"
echo "║           MatchMe API Documentation           ║"
echo "║              Generator (jq-free)              ║"
echo "╚════════════════════════════════════════════════╝"
echo -e "${NC}"

# Create output directory
mkdir -p "$OUTPUT_DIR"

# Function to make API requests
api_request() {
    local method=$1
    local endpoint=$2
    local data=$3
    local token=$4
    
    local response_file=$(mktemp)
    local headers_file=$(mktemp)
    
    local curl_cmd="curl -s -X $method '$API_BASE_URL$endpoint'"
    
    if [ -n "$data" ]; then
        curl_cmd="$curl_cmd -H 'Content-Type: application/json' -d '$data'"
    fi
    
    if [ -n "$token" ]; then
        curl_cmd="$curl_cmd -H 'Authorization: Bearer $token'"
    fi
    
    curl_cmd="$curl_cmd -o '$response_file' -w '%{http_code}' -D '$headers_file'"
    
    local status_code
    status_code=$(eval $curl_cmd)
    
    local body
    body=$(cat "$response_file")
    rm -f "$response_file" "$headers_file"
    
    echo "$body|$status_code"
}

# Function to generate endpoint documentation
generate_endpoint_doc() {
    local method=$1
    local path=$2
    local description=$3
    local auth_required=$4
    local request_body=$5
    local response_example=$6
    
    cat << EOF

### **$method $path**
**Description**: $description  
**Authentication**: $auth_required

EOF

    if [ -n "$request_body" ] && [ "$request_body" != "null" ]; then
        cat << EOF
**Request Body**:
\`\`\`json
$request_body
\`\`\`

EOF
    fi

    if [ -n "$response_example" ] && [ "$response_example" != "null" ]; then
        cat << EOF
**Response**:
\`\`\`json
$response_example
\`\`\`

EOF
    fi
}

# Check if server is running
check_server() {
    echo -e "${YELLOW}🔍 Checking if server is running...${NC}"
    response=$(api_request "GET" "/health" "")
    status_code=$(echo "$response" | sed 's/.*|//')
    
    if [ "$status_code" = "200" ]; then
        echo -e "${GREEN}✅ Server is running!${NC}"
        return 0
    else
        echo -e "${RED}❌ Server is not running or not accessible at $API_BASE_URL${NC}"
        echo -e "${YELLOW}Please start the server first:${NC}"
        echo -e "  go run backend/main.go"
        return 1
    fi
}

# Check dependencies
check_dependencies() {
    if ! command -v curl &> /dev/null; then
        echo -e "${RED}❌ curl is required but not installed.${NC}"
        echo -e "${YELLOW}Install curl:${NC}"
        echo -e "  Ubuntu/Debian: sudo apt-get install curl"
        echo -e "  macOS: brew install curl"
        echo -e "  Windows: Included with Git Bash or download separately"
        exit 1
    fi
}

# Generate documentation
generate_documentation() {
    echo -e "${GREEN}📝 Generating API Documentation...${NC}"
    
    # Start generating documentation
    cat > "$OUTPUT_DIR/API_SPECIFICATION.md" << EOF
# MatchMe API Specification

**Generated**: $TIMESTAMP  
**Base URL**: $API_BASE_URL  
**Environment**: Development

## 📋 Overview
RESTful API for the MatchMe application - a user matching and connection platform.

## 🔐 Authentication
Uses JWT Bearer Token authentication. Include the token in the Authorization header:
\`\`\`
Authorization: Bearer <your_jwt_token>
\`\`\`

## 📊 Rate Limiting
Currently no rate limiting in development mode.

---

## 🚀 API Endpoints

EOF

    # Health & Status Endpoints
    cat >> "$OUTPUT_DIR/API_SPECIFICATION.md" << EOF
## 🩺 Health & Status

EOF
    
    health_example='{
  "status": "ok",
  "environment": "development",
  "database": "connected"
}'
    generate_endpoint_doc "GET" "/health" "Check API health status" "No" "null" "$health_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"

    # Authentication Endpoints
    cat >> "$OUTPUT_DIR/API_SPECIFICATION.md" << EOF
## 🔐 Authentication

EOF
    
    register_example='{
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
}'
    generate_endpoint_doc "POST" "/auth/register" "Register a new user" "No" "{\"email\":\"user@example.com\",\"password\":\"password123\"}" "$register_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    login_example='{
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
}'
    generate_endpoint_doc "POST" "/auth/login" "Authenticate user and get JWT token" "No" "{\"email\":\"user@example.com\",\"password\":\"password123\"}" "$login_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    logout_example='{
  "message": "Operation successful",
  "data": {
    "message": "Logged out successfully"
  }
}'
    generate_endpoint_doc "POST" "/auth/logout" "Logout user (client should remove token)" "Yes" "null" "$logout_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"

    # Profile Management Endpoints
    cat >> "$OUTPUT_DIR/API_SPECIFICATION.md" << EOF
## 👤 Profile Management

EOF
    
    profile_example='{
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
}'
    generate_endpoint_doc "GET" "/api/me/profile" "Get authenticated user's complete profile" "Yes" "null" "$profile_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    update_profile_example='{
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
}'
    
    profile_data='{
  "first_name": "John",
  "last_name": "Doe",
  "bio": "Love hiking and outdoor activities",
  "location": "New York, NY",
  "interests": "{\"hobbies\":[\"hiking\",\"reading\"],\"music_genres\":[\"rock\",\"jazz\"]}",
  "music": "Rock, Jazz, Classical",
  "food": "Italian, Mexican, Japanese",
  "activities": "Hiking, Yoga, Reading",
  "looking_for": "[\"friendship\",\"hiking_partner\"]"
}'
    generate_endpoint_doc "PUT" "/api/me/profile" "Create or update user profile (requires minimum 5 biographical data points)" "Yes" "$profile_data" "$update_profile_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"

    # User Data Endpoints (Multiple Call Pattern)
    cat >> "$OUTPUT_DIR/API_SPECIFICATION.md" << EOF
## 👥 User Data (Multiple Call Pattern)

EOF
    
    user_basic_example='{
  "message": "Operation successful",
  "data": {
    "id": 1,
    "first_name": "John",
    "last_name": "Doe",
    "avatar_url": "/uploads/avatars/1-1234567890.jpg"
  }
}'
    generate_endpoint_doc "GET" "/api/me" "Shortcut to /users/{id} for authenticated user" "Yes" "null" "$user_basic_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    user_bio_example='{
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
}'
    generate_endpoint_doc "GET" "/api/me/bio" "Shortcut to /users/{id}/bio for authenticated user" "Yes" "null" "$user_bio_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    generate_endpoint_doc "GET" "/api/users/{id}" "Get user's basic information (name and avatar only)" "Yes" "null" "$user_basic_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    user_profile_example='{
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
}'
    generate_endpoint_doc "GET" "/api/users/{id}/profile" "Get user's public profile information" "Yes" "null" "$user_profile_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    generate_endpoint_doc "GET" "/api/users/{id}/bio" "Get user's biographical data for matching algorithms" "Yes" "null" "$user_bio_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"

    # Recommendations Endpoints
    cat >> "$OUTPUT_DIR/API_SPECIFICATION.md" << EOF
## 💫 Recommendations

EOF
    
    recommendations_example='{
  "message": "Operation successful",
  "data": {
    "user_ids": [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
  }
}'
    generate_endpoint_doc "GET" "/api/recommendations" "Get list of recommended user IDs (max 10)" "Yes" "null" "$recommendations_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    dismiss_example='{
  "message": "Operation successful",
  "data": {
    "message": "Recommendation dismissed",
    "reason": "not_interested"
  }
}'
    generate_endpoint_doc "POST" "/api/recommendations/{id}/dismiss" "Dismiss a recommendation so it doesn't appear again" "Yes" "{\"reason\":\"not_interested\"}" "$dismiss_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"

    # Connections Endpoints
    cat >> "$OUTPUT_DIR/API_SPECIFICATION.md" << EOF
## 🔗 Connections

EOF
    
    connections_example='{
  "message": "Operation successful",
  "data": {
    "user_ids": [2, 5, 8]
  }
}'
    generate_endpoint_doc "GET" "/api/connections" "Get list of connected user IDs" "Yes" "null" "$connections_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    pending_example='{
  "message": "Operation successful",
  "data": {
    "user_ids": [3, 7]
  }
}'
    generate_endpoint_doc "GET" "/api/connections/pending/incoming" "Get incoming connection requests" "Yes" "null" "$pending_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    generate_endpoint_doc "GET" "/api/connections/pending/outgoing" "Get outgoing connection requests" "Yes" "null" "$pending_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    connection_request_example='{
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
}'
    generate_endpoint_doc "POST" "/api/connections/request" "Send connection request to another user" "Yes" "{\"target_user_id\":2}" "$connection_request_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    accept_example='{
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
}'
    generate_endpoint_doc "POST" "/api/connections/{id}/accept" "Accept an incoming connection request" "Yes" "null" "$accept_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    generate_endpoint_doc "POST" "/api/connections/{id}/decline" "Decline an incoming connection request" "Yes" "null" "$accept_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    disconnect_example='{
  "message": "Operation successful",
  "data": {
    "message": "Disconnected successfully"
  }
}'
    generate_endpoint_doc "POST" "/api/connections/{id}/disconnect" "Remove an accepted connection" "Yes" "null" "$disconnect_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"

    # Development Endpoints
    cat >> "$OUTPUT_DIR/API_SPECIFICATION.md" << EOF
## 🛠 Development Endpoints
*Available only in development environment*

EOF
    
    db_info_example='{
  "message": "Operation successful",
  "data": {
    "database_type": "sqlite",
    "database_path": "/path/to/data/matchme.db",
    "environment": "development"
  }
}'
    generate_endpoint_doc "GET" "/dev/db-info" "Get database configuration information" "No" "null" "$db_info_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    reset_example='{
  "message": "Operation successful",
  "data": {
    "message": "Database reset successfully"
  }
}'
    generate_endpoint_doc "POST" "/dev/reset-db" "Reset database to initial state" "No" "null" "$reset_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    seed_example='{
  "message": "Operation successful",
  "data": {
    "message": "Test data seeded successfully",
    "users_created": 3
  }
}'
    generate_endpoint_doc "POST" "/dev/seed-data" "Seed database with test users (100+)" "No" "null" "$seed_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    
    matching_example='{
  "message": "Operation successful",
  "data": {
    "score": 75,
    "should_match": true,
    "explanation": "Match Analysis:\\n✓ Location compatibility: Good\\n✓ Interest compatibility: Moderate"
  }
}'
    generate_endpoint_doc "POST" "/dev/test-matching" "Test the matching algorithm between two profiles" "No" "{\"user1_profile\":{...},\"user2_profile\":{...}}" "$matching_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"

    # Upload Endpoints
    cat >> "$OUTPUT_DIR/API_SPECIFICATION.md" << EOF
## 📁 File Upload

EOF
    
    upload_example='{
  "message": "Operation successful",
  "data": {
    "url": "/uploads/avatars/1-1234567890.jpg"
  }
}'
    generate_endpoint_doc "POST" "/api/me/avatar" "Upload user avatar image" "Yes" "multipart/form-data" "$upload_example" >> "$OUTPUT_DIR/API_SPECIFICATION.md"
    generate_endpoint_doc "GET" "/uploads/avatars/{filename}" "Serve uploaded avatar images" "No" "null" "Binary image data" >> "$OUTPUT_DIR/API_SPECIFICATION.md"

    # Add API Usage Examples with Vanilla JavaScript
    cat >> "$OUTPUT_DIR/API_SPECIFICATION.md" << EOF
---

## 💡 API Usage Examples (Vanilla JavaScript)

### Basic API Client
\`\`\`javascript
class MatchMeAPI {
    constructor(baseURL = '$API_BASE_URL') {
        this.baseURL = baseURL;
        this.token = localStorage.getItem('matchme_token');
    }

    // Generic request method
    async request(endpoint, options = {}) {
        const url = \`\${this.baseURL}\${endpoint}\`;
        const headers = {
            'Content-Type': 'application/json',
            ...options.headers
        };

        // Add authorization header if token exists
        if (this.token) {
            headers['Authorization'] = \`Bearer \${this.token}\`;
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
                throw new Error(data.error || \`HTTP \${response.status}\`);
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

        const response = await fetch(\`\${this.baseURL}/api/me/avatar\`, {
            method: 'POST',
            headers: {
                'Authorization': \`Bearer \${this.token}\`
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
        return this.request(\`/api/users/\${userId}\`);
    }

    async getUserProfile(userId) {
        return this.request(\`/api/users/\${userId}/profile\`);
    }

    async getUserBio(userId) {
        return this.request(\`/api/users/\${userId}/bio\`);
    }

    // Recommendations methods
    async getRecommendations() {
        return this.request('/api/recommendations');
    }

    async dismissRecommendation(userId, reason = 'not_interested') {
        return this.request(\`/api/recommendations/\${userId}/dismiss\`, {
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
        return this.request(\`/api/connections/\${connectionId}/accept\`, {
            method: 'POST'
        });
    }

    async declineConnection(connectionId) {
        return this.request(\`/api/connections/\${connectionId}/decline\`, {
            method: 'POST'
        });
    }

    async disconnect(connectionId) {
        return this.request(\`/api/connections/\${connectionId}/disconnect\`, {
            method: 'POST'
        });
    }
}
\`\`\`

### Quick Start Example
\`\`\`html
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
\`\`\`

---

## 🚨 Error Handling
### Common HTTP Status Codes
- \`200 OK\` - Request successful
- \`201 Created\` - Resource created successfully
- \`400 Bad Request\` - Invalid request data
- \`401 Unauthorized\` - Authentication required or invalid
- \`403 Forbidden\` - Profile not complete or insufficient permissions
- \`404 Not Found\` - Resource not found or no permission to view
- \`409 Conflict\` - Resource already exists
- \`500 Internal Server Error\` - Server error

### Error Response Format
\`\`\`json
{
    "error": "Error description message"
}
\`\`\`

---

## 🔒 Security Notes

- Email addresses are private and never returned in user endpoints
- Profile visibility restricted to recommended/connected users only
- All passwords hashed with bcrypt + salt
- JWT tokens expire after 24 hours
- File uploads restricted to images with size limits

---
*Documentation generated automatically on $TIMESTAMP*
EOF

    echo -e "${GREEN}✅ API documentation generated: $OUTPUT_DIR/API_SPECIFICATION.md${NC}"
    echo -e "${BLUE}📄 Documentation includes:${NC}"
    echo -e "  - All 25+ API endpoints"
    echo -e "  - Vanilla JavaScript examples"
    echo -e "  - Complete API client class"
    echo -e "  - Quick start HTML template"
    echo -e "  - Error handling guide"
}

# Main execution
main() {
    check_dependencies
    if check_server; then
        generate_documentation
        echo -e "${GREEN}🎉 API documentation generation complete!${NC}"
        echo -e "${BLUE}📄 Output: $OUTPUT_DIR/API_SPECIFICATION.md${NC}"
    else
        exit 1
    fi
}

# Run main function at the end of the script
main