# Content Broadcasting System Backend

Production-oriented Node.js + Express backend for teacher content upload, principal approval, and public time-based broadcast delivery.

## Tech Stack
- Node.js (Express)
- PostgreSQL
- JWT Authentication
- RBAC (teacher/principal)
- Multer local file storage
- Optional Redis caching for live API

## Project Structure
src/
- controllers/
- routes/
- services/
- middlewares/
- models/
- utils/

## Setup
1. Install PostgreSQL and create database:
   - Database name example: content_broadcasting
2. Copy environment template:
   - cp .env.example .env
3. Update .env values (DATABASE_URL and JWT_SECRET are required).
4. Apply schema:
   - psql -d content_broadcasting -f sql/schema.sql
5. Install dependencies:
   - npm install
6. Run server:
   - npm run dev

## Environment Variables
- PORT=4000
- NODE_ENV=development
- DATABASE_URL=postgresql://postgres:postgres@localhost:5432/content_broadcasting
- JWT_SECRET=super_secret_change_me
- JWT_EXPIRES_IN=1d
- REDIS_URL=redis://localhost:6379
- USE_REDIS_CACHE=false
- UPLOAD_DIR=src/uploads
- MAX_FILE_SIZE_MB=10

## API Routes
Base URL: /api

### Auth
- POST /auth/register
- POST /auth/login

Register example payload:
{
  "name": "Alice Teacher",
  "email": "alice@example.com",
  "password": "StrongPass123",
  "role": "teacher"
}

### Teacher Content APIs
- POST /content/upload (multipart/form-data)
  - fields: title, subject, description(optional), start_time, end_time, rotation_duration(optional), file
- POST /content/:contentId/submit
- GET /content/mine?page=1&limit=20&status=pending&subject=math

### Principal Review APIs
- GET /content/review-queue?page=1&limit=20&status=pending
- POST /content/:contentId/approve
- POST /content/:contentId/reject
  - body: { "reason": "Policy violation" }

### Scheduling APIs (Teacher)
- GET /schedule/slots
- POST /schedule/slots
  - body: { "subject": "math", "rotation_duration_seconds": 300 }
- POST /schedule/slots/:slotId/schedule
  - body: { "content_ids": ["uuid-1", "uuid-2"] }

### Public Broadcast API
- GET /content/live/:teacherId

Response shape:
{
  "success": true,
  "data": {
    "teacherId": "...",
    "generatedAt": "2026-04-27T10:00:00.000Z",
    "subjects": [
      {
        "subject": "math",
        "slotId": "...",
        "activeContent": {
          "id": "...",
          "title": "Trigonometry Basics",
          "description": "...",
          "filePath": "uploads/1714200000-image.jpg",
          "fileMimeType": "image/jpeg",
          "startTime": "...",
          "endTime": "...",
          "rotationDurationSeconds": 300
        }
      }
    ]
  }
}

If no valid content is available, subjects is an empty array and message is returned.

## Lifecycle
- uploaded -> pending -> approved/rejected

## Scheduling Logic Summary
- Only approved and time-window-valid content is considered.
- Content is grouped by subject slot.
- For each slot, cycle duration = sum(item durations).
- Active index uses currentEpochSeconds % cycleDuration.
- Sequence order controls play order in the cycle.

## Security Notes
- JWT validation on private routes.
- Role checks via middleware.
- bcrypt hashing for passwords.
- File type and size constraints (jpg/png/gif, max 10MB).
- Rate limiting globally and on public live route.

## Bonus Features Included
- Redis cache for /api/content/live/:teacherId (optional toggle)
- Pagination/filtering for listing APIs
- Rate limiting middleware

## Optional Extensions
- Replace local storage with S3.
- Add asynchronous image optimization pipeline.
- Add refresh tokens and token revocation list.
