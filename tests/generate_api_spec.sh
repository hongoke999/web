#!/bin/bash

echo "=== MatchMe API Specification Generator ==="
echo ""

# Configuration
BASE_URL="http://localhost:8080"
OUTPUT_FILE="api_specification.md"
TEST_USER_EMAIL="api_spec_test@example.com"
TEST_USER_PASSWORD="password123"

# Function to make API call and capture response
api_call() {
    local method=$1
    local endpoint=$2
    local token=$3
    local data=$4
    local description=$5
    
    echo "Testing: $description"
    echo "Endpoint: $method $endpoint"
    
    local response
    if [ -n "$token" ]; then
        if [ -n "$data" ]; then
            response=$(curl -s -w "\n%{http_code}" -X "$method" "$BASE_URL$endpoint" \
                -H "Authorization: Bearer $token" \
                -H "Content-Type: application/json" \
                -d "$data")
        else
            response=$(curl -s -w "\n%{http_code}" -X "$method" "$BASE_URL$endpoint" \
                -H "Authorization: Bearer $token")
        fi
    else
        if [ -n "$data" ]; then
            response=$(curl -s -w "\n%{http_code}" -X "$method" "$BASE_URL$endpoint" \
                -H "Content-Type: application/json" \
                -d "$data")
        else
            response=$(curl -s -w "\n%{http_code}" -X "$method" "$BASE_URL$endpoint")
        fi
    fi
    
    local body=$(echo "$response" | head -n -1)
    local status_code=$(echo "$response" | tail -1)
    
    echo "Status: $status_code"
    echo "Response: $body"
    echo ""
    
    # Return both body and status code
    echo "$body"
    return $status_code
}

# Initialize API specification file
init_api_spec() {
    cat > "$OUTPUT_FILE" << EOF
# MatchMe API Specification

## Overview
RESTful API for the MatchMe application - a user matching and connection platform.

**Base URL**: \`http://localhost:8080\`

**Authentication**: JWT Bearer Token

## Authentication
All protected endpoints require a JWT token in the Authorization header:
\`\`\`
Authorization: Bearer <your_jwt_token>
\`\`\`

## Rate Limiting
Currently no rate limiting in development mode.

## Common Response Formats

### Success Response
\`\`\`json
{
    "message": "Operation successful",
    "data": { ... }
}
\`\`\`

### Error Response
\`\`\`json
{
    "error": "Error description"
}
\`\`\`

---

## Endpoints

EOF
    echo "✓ API specification file initialized"
}

# Test Authentication Endpoints
test_auth_endpoints() {
    echo "=== Testing Authentication Endpoints ==="
    
    cat >> "$OUTPUT_FILE" << EOF
### Authentication Endpoints

EOF

    # Test Health Check
    response=$(api_call "GET" "/health" "" "" "Health Check")
    cat >> "$OUTPUT_FILE" << EOF
#### Health Check
- **URL**: \`GET /health\`
- **Description**: Check API health status
- **Authentication**: None
- **Response**:
\`\`\`json
$response
\`\`\`

EOF

    # Test Registration
    register_data="{\"email\":\"$TEST_USER_EMAIL\",\"password\":\"$TEST_USER_PASSWORD\"}"
    response=$(api_call "POST" "/auth/register" "" "$register_data" "User Registration")
    cat >> "$OUTPUT_FILE" << EOF
#### Register User
- **URL**: \`POST /auth/register\`
- **Description**: Register a new user
- **Authentication**: None
- **Request Body**:
\`\`\`json
{
    "email": "string (required, unique)",
    "password": "string (required, min 6 characters)"
}
\`\`\`
- **Success Response**:
\`\`\`json
$response
\`\`\`

EOF

    # Extract token from registration response
    TOKEN=$(echo "$response" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)

    # Test Duplicate Registration
    duplicate_response=$(api_call "POST" "/auth/register" "" "$register_data" "Duplicate Registration (Should Fail)")
    cat >> "$OUTPUT_FILE" << EOF
#### Duplicate Registration (Error Case)
- **URL**: \`POST /auth/register\`
- **Description**: Attempt to register with existing email
- **Authentication**: None
- **Request Body**: Same as registration
- **Error Response**:
\`\`\`json
$duplicate_response
\`\`\`

EOF

    # Test Login
    login_data="{\"email\":\"$TEST_USER_EMAIL\",\"password\":\"$TEST_USER_PASSWORD\"}"
    login_response=$(api_call "POST" "/auth/login" "" "$login_data" "User Login")
    cat >> "$OUTPUT_FILE" << EOF
#### Login
- **URL**: \`POST /auth/login\`
- **Description**: Authenticate user and get JWT token
- **Authentication**: None
- **Request Body**:
\`\`\`json
{
    "email": "string (required)",
    "password": "string (required)"
}
\`\`\`
- **Success Response**:
\`\`\`json
$login_response
\`\`\`

EOF

    # Test Invalid Login
    invalid_login_data="{\"email\":\"$TEST_USER_EMAIL\",\"password\":\"wrongpassword\"}"
    invalid_login_response=$(api_call "POST" "/auth/login" "" "$invalid_login_data" "Invalid Login (Should Fail)")
    cat >> "$OUTPUT_FILE" << EOF
#### Invalid Login (Error Case)
- **URL**: \`POST /auth/login\`
- **Description**: Attempt login with wrong credentials
- **Authentication**: None
- **Request Body**: Same as login
- **Error Response**:
\`\`\`json
$invalid_login_response
\`\`\`

EOF

    # Test Logout
    logout_response=$(api_call "POST" "/auth/logout" "$TOKEN" "" "User Logout")
    cat >> "$OUTPUT_FILE" << EOF
#### Logout
- **URL**: \`POST /auth/logout\`
- **Description**: Logout user (client should remove token)
- **Authentication**: Required
- **Success Response**:
\`\`\`json
$logout_response
\`\`\`

EOF

    echo "✓ Authentication endpoints documented"
}

# Test Profile Endpoints
test_profile_endpoints() {
    echo "=== Testing Profile Endpoints ==="
    
    # Get fresh token
    login_data="{\"email\":\"$TEST_USER_EMAIL\",\"password\":\"$TEST_USER_PASSWORD\"}"
    login_response=$(curl -s -X POST "$BASE_URL/auth/login" \
        -H "Content-Type: application/json" \
        -d "$login_data")
    TOKEN=$(echo "$login_response" | grep -o '"token":"[^"]*"' | cut -d'"' -f4)
    
    cat >> "$OUTPUT_FILE" << EOF
### Profile Endpoints

EOF

    # Test Get Current User Profile (before creation)
    profile_response=$(api_call "GET" "/api/me/profile" "$TOKEN" "" "Get Current User Profile (Before Creation)")
    cat >> "$OUTPUT_FILE" << EOF
#### Get Current User Profile (Not Created)
- **URL**: \`GET /api/me/profile\`
- **Description**: Get authenticated user's profile
- **Authentication**: Required
- **Error Response** (if profile not created):
\`\`\`json
$profile_response
\`\`\`

EOF

    # Test Create Profile
    profile_data='{
        "first_name": "API",
        "last_name": "Tester",
        "bio": "User for API specification generation",
        "location": "Test City",
        "interests": "[\"testing\", \"documentation\"]",
        "music": "Test Music",
        "food": "Test Food",
        "activities": "Testing, Documenting",
        "looking_for": "API testing"
    }'
    create_profile_response=$(api_call "PUT" "/api/me/profile" "$TOKEN" "$profile_data" "Create User Profile")
    cat >> "$OUTPUT_FILE" << EOF
#### Create/Update Profile
- **URL**: \`PUT /api/me/profile\`
- **Description**: Create or update user profile
- **Authentication**: Required
- **Request Body**:
\`\`\`json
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
\`\`\`
- **Success Response**:
\`\`\`json
$create_profile_response
\`\`\`

EOF

    # Test Get Current User Profile (after creation)
    profile_response=$(api_call "GET" "/api/me/profile" "$TOKEN" "" "Get Current User Profile (After Creation)")
    cat >> "$OUTPUT_FILE" << EOF
#### Get Current User Profile
- **URL**: \`GET /api/me/profile\`
- **Description**: Get authenticated user's profile
- **Authentication**: Required
- **Success Response**:
\`\`\`json
$profile_response
\`\`\`

EOF

    # Extract user ID from profile response
    USER_ID=$(echo "$create_profile_response" | grep -o '"user_id":[0-9]*' | cut -d':' -f2)

    # Test Get User Public Profile
    public_profile_response=$(api_call "GET" "/api/users/$USER_ID/profile" "$TOKEN" "" "Get User Public Profile")
    cat >> "$OUTPUT_FILE" << EOF
#### Get User Public Profile
- **URL**: \`GET /api/users/{id}/profile\`
- **Description**: Get public profile data for a user
- **Authentication**: Required
- **Parameters**:
  - \`id\`: User ID (integer)
- **Success Response**:
\`\`\`json
$public_profile_response
\`\`\`

EOF

    # Test Get User Bio
    bio_response=$(api_call "GET" "/api/users/$USER_ID/bio" "$TOKEN" "" "Get User Bio Data")
    cat >> "$OUTPUT_FILE" << EOF
#### Get User Bio Data
- **URL**: \`GET /api/users/{id}/bio\`
- **Description**: Get biographical data for recommendations
- **Authentication**: Required
- **Parameters**:
  - \`id\`: User ID (integer)
- **Success Response**:
\`\`\`json
$bio_response
\`\`\`

EOF

    echo "✓ Profile endpoints documented"
}

# Test Protected Routes
test_protected_routes() {
    echo "=== Testing Protected Routes ==="
    
    cat >> "$OUTPUT_FILE" << EOF
### Protected Routes

EOF

    # Test Protected Route with valid token
    protected_response=$(api_call "GET" "/api/protected" "$TOKEN" "" "Access Protected Route")
    cat >> "$OUTPUT_FILE" << EOF
#### Protected Route Example
- **URL**: \`GET /api/protected\`
- **Description**: Example protected endpoint
- **Authentication**: Required
- **Success Response**:
\`\`\`json
$protected_response
\`\`\`

EOF

    # Test Protected Route without token
    no_token_response=$(api_call "GET" "/api/protected" "" "" "Access Protected Route Without Token (Should Fail)")
    cat >> "$OUTPUT_FILE" << EOF
#### Protected Route Without Token (Error Case)
- **URL**: \`GET /api/protected\`
- **Description**: Attempt to access protected route without authentication
- **Authentication**: None (should fail)
- **Error Response**:
\`\`\`json
$no_token_response
\`\`\`

EOF

    echo "✓ Protected routes documented"
}

# Test Development Endpoints
test_dev_endpoints() {
    echo "=== Testing Development Endpoints ==="
    
    cat >> "$OUTPUT_FILE" << EOF
### Development Endpoints
*Note: These endpoints are only available in development mode*

EOF

    # Test Database Info
    db_info_response=$(api_call "GET" "/dev/db-info" "" "" "Get Database Info")
    cat >> "$OUTPUT_FILE" << EOF
#### Database Information
- **URL**: \`GET /dev/db-info\`
- **Description**: Get database configuration information
- **Authentication**: None (development only)
- **Response**:
\`\`\`json
$db_info_response
\`\`\`

EOF

    echo "✓ Development endpoints documented"
}

# Generate Frontend Integration Examples
generate_frontend_examples() {
    echo "=== Generating Frontend Integration Examples ==="
    
    cat >> "$OUTPUT_FILE" << EOF
## Frontend Integration Examples

### JavaScript/TypeScript API Client

\`\`\`typescript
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
            headers['Authorization'] = \`Bearer \${this.token}\`;
        }

        const response = await fetch(\`\${this.baseURL}\${endpoint}\`, {
            headers,
            ...options,
        });

        if (!response.ok) {
            throw new Error(\`API error: \${response.status}\`);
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
        return this.request(\`/api/users/\${userId}/profile\`);
    }

    async getUserBio(userId: number) {
        return this.request(\`/api/users/\${userId}/bio\`);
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
\`\`\`

### Common Frontend Patterns

#### 1. Authentication Flow
\`\`\`javascript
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
\`\`\`

#### 2. Error Handling
\`\`\`javascript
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
\`\`\`

#### 3. Loading Recommendations Pattern
\`\`\`javascript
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
\`\`\`

EOF

    echo "✓ Frontend examples generated"
}

# Main execution
main() {
    echo "Starting API specification generation..."
    
    # Check if server is running
    if ! curl -s "$BASE_URL/health" > /dev/null; then
        echo "✗ Server is not running on $BASE_URL"
        echo "Please start the server first: go run main.go"
        exit 1
    fi
    
    # Reset database to ensure clean state
    echo "Resetting database for clean test state..."
    curl -s -X POST "$BASE_URL/dev/reset-db" > /dev/null
    sleep 2
    
    # Initialize API spec
    init_api_spec
    
    # Test all endpoints
    test_auth_endpoints
    test_profile_endpoints
    test_protected_routes
    test_dev_endpoints
    generate_frontend_examples
    
    echo "✓ API specification generated: $OUTPUT_FILE"
    echo "You can now share $OUTPUT_FILE with frontend developers"
    
    # Show file location
    echo ""
    echo "File location: $(pwd)/$OUTPUT_FILE"
}

# Run main function
main