# Match-Me Backend API Test Report

**Generated:** Tue, Oct 21, 2025 1:21:51 PM  
**Base URL:** http://localhost:8080  
**Environment:** Manual Testing

🔴 **Overall Status:** 30/51 tests passed

## Test Summary

| Category | Total Tests | 🟢 Passed | 🔴 Failed |
| -------- | ----------- | --------- | --------- |

## 🔍 Health Checks

### Test Results

| #   | Test Description | Method | Endpoint   | Status      | Code       | Notes      |
| --- | ---------------- | ------ | ---------- | ----------- | ---------- | ---------- |
| 1   | Health Check     | GET    | /health    | 🟢 **PASS** | 🟢 **200** | ✅ Success |
| 2   | Readiness Check  | GET    | /ready     | 🟢 **PASS** | 🟢 **200** | ✅ Success |
| 3   | Liveness Check   | GET    | /live      | 🟢 **PASS** | 🟢 **200** | ✅ Success |
| 4   | WebSocket Health | GET    | /ws-health | 🟢 **PASS** | 🟢 **200** | ✅ Success |

**Section Summary:** 4/4 tests passed (100%)

---

## 🔐 Authentication

### Test Results

| #   | Test Description     | Method | Endpoint       | Status      | Code       | Notes                         |
| --- | -------------------- | ------ | -------------- | ----------- | ---------- | ----------------------------- |
| 5   | Register New User    | POST   | /auth/register | 🟢 **PASS** | 🟢 **201** | ✅ Success - Token extracted  |
| 6   | Register Second User | POST   | /auth/register | 🟢 **PASS** | 🟢 **201** | ✅ Success - Token2 extracted |
| 7   | Login First User     | POST   | /auth/login    | 🟢 **PASS** | 🟢 **200** | ✅ Success - Token extracted  |
| 8   | Login Second User    | POST   | /auth/login    | 🟢 **PASS** | 🟢 **200** | ✅ Success - Token2 extracted |
| 9   | Test Protected Route | GET    | /api/protected | 🟢 **PASS** | 🟢 **200** | ✅ Success                    |

**Section Summary:** 5/5 tests passed (100%)

---

## 👤 Profile Management

### Test Results

| #   | Test Description            | Method | Endpoint             | Status      | Code       | Notes                             |
| --- | --------------------------- | ------ | -------------------- | ----------- | ---------- | --------------------------------- |
| 10  | Create First User Profile   | PUT    | /api/me/profile      | 🟢 **PASS** | 🟢 **201** | ✅ Success                        |
| 11  | Create Second User Profile  | PUT    | /api/me/profile      | 🟢 **PASS** | 🟢 **201** | ✅ Success                        |
| 12  | Get Current User Profile    | GET    | /api/me/profile      | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 13  | Get Current User Basic Info | GET    | /api/me              | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 14  | Get Current User Bio        | GET    | /api/me/bio          | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 15  | Get User Basic Info         | GET    | /api/users/2         | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 16  | Get User Public Profile     | GET    | /api/users/2/profile | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 17  | Get User Bio                | GET    | /api/users/2/bio     | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |

**Section Summary:** 5/8 tests passed (62%)

---

## 💫 Recommendations & Matching

### Test Results

| #   | Test Description             | Method | Endpoint                       | Status      | Code       | Notes      |
| --- | ---------------------------- | ------ | ------------------------------ | ----------- | ---------- | ---------- |
| 18  | Get Recommendations          | GET    | /api/recommendations           | 🟢 **PASS** | 🟢 **200** | ✅ Success |
| 19  | Get Enhanced Recommendations | GET    | /api/recommendations/enhanced  | 🟢 **PASS** | 🟢 **200** | ✅ Success |
| 20  | Dismiss Recommendation       | POST   | /api/recommendations/2/dismiss | 🟢 **PASS** | 🟢 **200** | ✅ Success |

**Section Summary:** 3/3 tests passed (100%)

---

## 🔗 Connections

### Test Results

| #   | Test Description                 | Method | Endpoint                       | Status      | Code       | Notes                             |
| --- | -------------------------------- | ------ | ------------------------------ | ----------- | ---------- | --------------------------------- |
| 21  | Send Connection Request          | POST   | /api/connections/request       | 🔴 FAIL     | 🟡 409     | ⚠️ Client Error - May be expected |
| 22  | Get Pending Incoming Connections | GET    | ...onnections/pending/incoming | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 23  | Get Pending Outgoing Connections | GET    | ...onnections/pending/outgoing | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 24  | Accept Connection Request        | POST   | /api/connections/1/accept      | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 25  | Get Connections List             | GET    | /api/connections               | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |

**Section Summary:** 3/5 tests passed (60%)

---

## 💬 Chat System

### Test Results

| #   | Test Description         | Method | Endpoint                        | Status      | Code       | Notes                             |
| --- | ------------------------ | ------ | ------------------------------- | ----------- | ---------- | --------------------------------- |
| 26  | Send Chat Message        | POST   | /api/chats/messages             | 🔴 FAIL     | 🔴 500     | ❌ Server Error                   |
| 27  | Get Chats List           | GET    | /api/chats                      | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 28  | Get Chat Messages        | GET    | ...\_2/messages?page=1&limit=50 | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 29  | Get Unread Message Count | GET    | /api/chats/unread-count         | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 30  | Mark Message as Read     | PUT    | /api/chats/messages/1/read      | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 31  | Mark Entire Chat as Read | PUT    | /api/chats/chat_1_2/read        | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 32  | Send Typing Indicator    | POST   | /api/chats/typing               | 🔴 FAIL     | 🟡 403     | ⚠️ Client Error - May be expected |

**Section Summary:** 2/7 tests passed (28%)

---

## 🌐 Online Status & WebSocket

### Test Results

| #   | Test Description           | Method | Endpoint             | Status      | Code       | Notes      |
| --- | -------------------------- | ------ | -------------------- | ----------- | ---------- | ---------- |
| 33  | Get Online Status          | GET    | /api/users/2/online  | 🟢 **PASS** | 🟢 **200** | ✅ Success |
| 34  | Get Multiple Online Status | POST   | /api/online-status   | 🟢 **PASS** | 🟢 **200** | ✅ Success |
| 35  | Get Online Users           | GET    | /api/ws/online-users | 🟢 **PASS** | 🟢 **200** | ✅ Success |

**Section Summary:** 3/3 tests passed (100%)

---

## 📁 File Upload

### Test Results

| #   | Test Description       | Method | Endpoint       | Status  | Code   | Notes                             |
| --- | ---------------------- | ------ | -------------- | ------- | ------ | --------------------------------- |
| 36  | Upload Avatar Endpoint | POST   | /api/me/avatar | 🔴 FAIL | 🟡 400 | ⚠️ Client Error - May be expected |

**Section Summary:** 0/1 tests passed (0%)

---

## ⚙️ Development Endpoints

### Test Results

| #   | Test Description        | Method | Endpoint           | Status  | Code   | Notes                             |
| --- | ----------------------- | ------ | ------------------ | ------- | ------ | --------------------------------- |
| 37  | Get Database Info       | GET    | /dev/db-info       | 🔴 FAIL | 🟡 401 | ⚠️ Client Error - May be expected |
| 38  | Reset Database          | POST   | /dev/reset-db      | 🔴 FAIL | 🟡 401 | ⚠️ Client Error - May be expected |
| 39  | Seed Test Data          | POST   | /dev/seed-data     | 🔴 FAIL | 🟡 401 | ⚠️ Client Error - May be expected |
| 40  | Test Matching Algorithm | POST   | /dev/test-matching | 🔴 FAIL | 🟡 401 | ⚠️ Client Error - May be expected |

**Section Summary:** 0/4 tests passed (0%)

---

## 📚 API Documentation

### Test Results

| #   | Test Description      | Method | Endpoint  | Status      | Code       | Notes      |
| --- | --------------------- | ------ | --------- | ----------- | ---------- | ---------- |
| 41  | Get API Documentation | GET    | /api-docs | 🟢 **PASS** | 🟢 **200** | ✅ Success |

**Section Summary:** 1/1 tests passed (100%)

---

## 🧹 Cleanup

### Test Results

| #   | Test Description                   | Method | Endpoint                      | Status      | Code       | Notes                             |
| --- | ---------------------------------- | ------ | ----------------------------- | ----------- | ---------- | --------------------------------- |
| 42  | Disconnect from User               | POST   | /api/connections/1/disconnect | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 43  | Decline Connection (test endpoint) | POST   | /api/connections/1/decline    | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 44  | Logout First User                  | POST   | /auth/logout                  | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 45  | Logout Second User                 | POST   | /auth/logout                  | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |

**Section Summary:** 2/4 tests passed (50%)

---

## 🚨 Error Cases

### Test Results

| #   | Test Description           | Method | Endpoint              | Status      | Code       | Notes                             |
| --- | -------------------------- | ------ | --------------------- | ----------- | ---------- | --------------------------------- |
| 46  | Test Unauthorized Access   | GET    | /api/me               | 🔴 FAIL     | 🟡 401     | ⚠️ Client Error - May be expected |
| 47  | Test Invalid Endpoint      | GET    | /api/invalid-endpoint | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 48  | Register with Invalid Data | POST   | /auth/register        | 🔴 FAIL     | 🟡 400     | ⚠️ Client Error - May be expected |
| 49  | Login with Wrong Password  | POST   | /auth/login           | 🔴 FAIL     | 🟡 401     | ⚠️ Client Error - May be expected |
| 50  | Final Health Check         | GET    | /health               | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |

**Section Summary:** 1/5 tests passed (20%)

---

## 🚦 Rate Limiting Test

### Test Results

| #   | Test Description   | Method | Endpoint | Status      | Code       | Notes            |
| --- | ------------------ | ------ | -------- | ----------- | ---------- | ---------------- |
| 51  | Rate Limiting Test | GET    | /api/me  | 🟢 **PASS** | 🔴 200/429 | ✅ Request 5: OK |

**Section Summary:** 1/1 tests passed (100%)

---

## Detailed Test Results

### 📊 Complete Test Results Table

| #   | Test Description                   | Method | Endpoint                                     | Status      | Code       | Notes                             |
| --- | ---------------------------------- | ------ | -------------------------------------------- | ----------- | ---------- | --------------------------------- |
| 1   | Health Check                       | GET    | /health                                      | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 2   | Readiness Check                    | GET    | /ready                                       | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 3   | Liveness Check                     | GET    | /live                                        | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 4   | WebSocket Health                   | GET    | /ws-health                                   | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 5   | Register New User                  | POST   | /auth/register                               | 🟢 **PASS** | 🟢 **201** | ✅ Success - Token extracted      |
| 6   | Register Second User               | POST   | /auth/register                               | 🟢 **PASS** | 🟢 **201** | ✅ Success - Token2 extracted     |
| 7   | Login First User                   | POST   | /auth/login                                  | 🟢 **PASS** | 🟢 **200** | ✅ Success - Token extracted      |
| 8   | Login Second User                  | POST   | /auth/login                                  | 🟢 **PASS** | 🟢 **200** | ✅ Success - Token2 extracted     |
| 9   | Test Protected Route               | GET    | /api/protected                               | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 10  | Create First User Profile          | PUT    | /api/me/profile                              | 🟢 **PASS** | 🟢 **201** | ✅ Success                        |
| 11  | Create Second User Profile         | PUT    | /api/me/profile                              | 🟢 **PASS** | 🟢 **201** | ✅ Success                        |
| 12  | Get Current User Profile           | GET    | /api/me/profile                              | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 13  | Get Current User Basic Info        | GET    | /api/me                                      | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 14  | Get Current User Bio               | GET    | /api/me/bio                                  | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 15  | Get User Basic Info                | GET    | /api/users/2                                 | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 16  | Get User Public Profile            | GET    | /api/users/2/profile                         | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 17  | Get User Bio                       | GET    | /api/users/2/bio                             | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 18  | Get Recommendations                | GET    | /api/recommendations                         | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 19  | Get Enhanced Recommendations       | GET    | /api/recommendations/enhanced                | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 20  | Dismiss Recommendation             | POST   | /api/recommendations/2/dismiss               | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 21  | Send Connection Request            | POST   | /api/connections/request                     | 🔴 FAIL     | 🟡 409     | ⚠️ Client Error - May be expected |
| 22  | Get Pending Incoming Connections   | GET    | /api/connections/pending/incoming            | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 23  | Get Pending Outgoing Connections   | GET    | /api/connections/pending/outgoing            | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 24  | Accept Connection Request          | POST   | /api/connections/1/accept                    | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 25  | Get Connections List               | GET    | /api/connections                             | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 26  | Send Chat Message                  | POST   | /api/chats/messages                          | 🔴 FAIL     | 🔴 500     | ❌ Server Error                   |
| 27  | Get Chats List                     | GET    | /api/chats                                   | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 28  | Get Chat Messages                  | GET    | /api/chats/chat_1_2/messages?page=1&limit=50 | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 29  | Get Unread Message Count           | GET    | /api/chats/unread-count                      | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 30  | Mark Message as Read               | PUT    | /api/chats/messages/1/read                   | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 31  | Mark Entire Chat as Read           | PUT    | /api/chats/chat_1_2/read                     | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 32  | Send Typing Indicator              | POST   | /api/chats/typing                            | 🔴 FAIL     | 🟡 403     | ⚠️ Client Error - May be expected |
| 33  | Get Online Status                  | GET    | /api/users/2/online                          | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 34  | Get Multiple Online Status         | POST   | /api/online-status                           | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 35  | Get Online Users                   | GET    | /api/ws/online-users                         | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 36  | Upload Avatar Endpoint             | POST   | /api/me/avatar                               | 🔴 FAIL     | 🟡 400     | ⚠️ Client Error - May be expected |
| 37  | Get Database Info                  | GET    | /dev/db-info                                 | 🔴 FAIL     | 🟡 401     | ⚠️ Client Error - May be expected |
| 38  | Reset Database                     | POST   | /dev/reset-db                                | 🔴 FAIL     | 🟡 401     | ⚠️ Client Error - May be expected |
| 39  | Seed Test Data                     | POST   | /dev/seed-data                               | 🔴 FAIL     | 🟡 401     | ⚠️ Client Error - May be expected |
| 40  | Test Matching Algorithm            | POST   | /dev/test-matching                           | 🔴 FAIL     | 🟡 401     | ⚠️ Client Error - May be expected |
| 41  | Get API Documentation              | GET    | /api-docs                                    | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 42  | Disconnect from User               | POST   | /api/connections/1/disconnect                | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 43  | Decline Connection (test endpoint) | POST   | /api/connections/1/decline                   | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 44  | Logout First User                  | POST   | /auth/logout                                 | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 45  | Logout Second User                 | POST   | /auth/logout                                 | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 46  | Test Unauthorized Access           | GET    | /api/me                                      | 🔴 FAIL     | 🟡 401     | ⚠️ Client Error - May be expected |
| 47  | Test Invalid Endpoint              | GET    | /api/invalid-endpoint                        | 🔴 FAIL     | 🟡 404     | ⚠️ Client Error - May be expected |
| 48  | Register with Invalid Data         | POST   | /auth/register                               | 🔴 FAIL     | 🟡 400     | ⚠️ Client Error - May be expected |
| 49  | Login with Wrong Password          | POST   | /auth/login                                  | 🔴 FAIL     | 🟡 401     | ⚠️ Client Error - May be expected |
| 50  | Final Health Check                 | GET    | /health                                      | 🟢 **PASS** | 🟢 **200** | ✅ Success                        |
| 51  | Rate Limiting Test                 | GET    | /api/me                                      | 🟢 **PASS** | 🔴 200/429 | ✅ Request 5: OK                  |

### 📈 Test Metrics

- **Total Tests:** 51
- **🟢 Passed:** 30
- **🔴 Failed:** 21
- **Success Rate:** 58%
- **Execution Time:** Tue, Oct 21, 2025 1:22:26 PM

### 🎯 Status Legend

- 🟢 **PASS** - Successful request (HTTP 2xx)
- 🟡 **WARNING** - Client error (HTTP 4xx) - May be expected behavior
- 🔴 **FAIL** - Server error or connection issue (HTTP 5xx/000)

### 🔍 Test Coverage Summary

| Category                   | Endpoints Tested |
| -------------------------- | ---------------- |
| Health Checks              | 4                |
| Authentication             | 9                |
| Profile Management         | 8                |
| Recommendations & Matching | 3                |
| Connections                | 5                |
| Chat System                | 7                |
| Online Status              | 3                |
| File Upload                | 1                |
| Development                | 4                |
| API Documentation          | 1                |
| Cleanup                    | 4                |
| Error Cases                | 4                |
| Rate Limiting              | 1                |
| **Total**                  | **51**           |
