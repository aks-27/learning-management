# ExamPulse — Online Examination Portal (MEAN Stack)

A full-stack Online Examination Portal built with **MongoDB 4**, **Express.js**, **Angular 10**, and **Node.js 14** featuring a backend-enforced 30-minute countdown timer, real-time candidate activity tracking, page-refresh/disconnect recovery, duplicate-submission prevention, secure server-side result calculation, and an Admin Panel.

---

## Key Features

### Candidate Examination Interface
- **JWT Authentication**: Login and Candidate Registration with role-based routing.
- **Single-Question Focus**: Displays one question at a time with 4 multiple-choice options (`A`–`D`), **Previous**, **Next**, and **Submit** controls.
- **Question Navigation Palette**: Visual status indicators for Current, Answered, Viewed (Unanswered), and Not Visited questions.
- **Immediate Persistence**: Selecting or changing an answer saves immediately to MongoDB.

### Backend-Enforced 30-Minute Timer & Resilience
- **Strict 30-Minute Duration**: Exam duration is enforced at `30` minutes (`1800` seconds) at schema, service, and controller levels.
- **Server-Authoritative Clock**: `startedAt` and `expiresAt` are set and validated on the backend. Every API call verifies `Date.now() < attempt.expiresAt`.
- **Auto-Submit & Lockout**: Automatically submits on `00:00` or when an expired session reconnects (`AUTO_SUBMITTED`), blocking any further answers.
- **Refresh & Disconnect Recovery**: Refreshing or reopening the browser resumes the active `IN_PROGRESS` attempt with exact remaining time, saved answers, and last active question index.
- **Duplicate Submission Prevention**: Enforced via unique compound index `{ examId: 1, candidateId: 1 }` and atomic status transitions (`status: 'IN_PROGRESS'` -> `'SUBMITTED' | 'AUTO_SUBMITTED'`), returning `409 Conflict` on duplicate attempts/submissions.

### Real-Time Candidate Activity Tracking
All events are persisted in MongoDB (`examattempts` + `activitylogs`):
- Examination start & resumption timestamps
- Questions viewed & navigation transitions
- Answers selected & answers changed (with previous and new option index)
- Attempted vs. unanswered status per question
- Time spent per question (tracked via navigation transitions, answer events, 15s heartbeats, and `visibilitychange` / `beforeunload` keepalive flushes)
- Submission timestamp & completion reason (`MANUAL`, `TIMER_EXPIRED`, `DISCONNECT_EXPIRY`)

### Secure Result Calculation
Calculated exclusively on the backend from authoritative `Question` documents (`correctOptionIndex` is never sent to candidates during an active exam):
- Total Questions, Attempted, Unanswered, Correct, Incorrect
- Final Marks Obtained / Total Marks
- Overall Percentage & Pass/Fail Status

### Admin Panel
- Create, edit, publish/unpublish, and delete 30-minute examinations
- Add, edit, and delete questions with 4 options, correct answer selection, and marks
- View candidate examination results (filterable by exam, status, and search)
- Inspect detailed per-question activity & chronological event timelines

---

## Project Structure

```text
e:\learning-management\
├── backend/
│   ├── src/
│   │   ├── config/          # Environment & MongoDB connection (supports MongoDB 4 & --memory demo)
│   │   ├── controllers/     # Auth, Exam, Attempt, and Admin HTTP handlers
│   │   ├── middleware/      # JWT auth, role guard, validation, error handler
│   │   ├── models/          # Mongoose schemas: User, Exam, Question, ExamAttempt, ActivityLog
│   │   ├── routes/          # Modular REST API routes under /api
│   │   ├── services/        # Business logic, backend timer enforcement, result & activity services
│   │   └── utils/           # Seed script for demo users & sample exams
│   └── tests/               # Mocha + Supertest integration suite
├── frontend/                # Angular 10 application
│   └── src/app/
│       ├── core/            # Models, services, AuthGuard, RoleGuard, JwtInterceptor
│       ├── shared/          # Navbar component
│       └── features/        # Auth, Candidate (Dashboard, ExamRunner, Result), Admin Panel
└── docs/
    ├── mongodb-schema.md    # MongoDB collection structure & indexes
    ├── api-documentation.md # REST API reference
    └── postman_collection.json
```

---

## Prerequisites

- **Node.js**: v14.x (compatible with Node 14+)
- **MongoDB**: v4.x running locally on `mongodb://127.0.0.1:27017` (or set `MONGODB_URI` in `backend/.env`; a `--memory` demo flag is also provided if MongoDB is not installed locally)
- **Angular CLI**: v10 (included in `frontend/node_modules`)

---

## Setup & Execution Instructions

### 1. Configure & Start Backend
```bash
cd backend
npm install
cp .env.example .env
```
Edit `backend/.env` if your MongoDB 4 instance runs on a custom URI or port.

Start the backend (automatically seeds sample users and 2 examinations on first run):
```bash
# With local MongoDB 4:
npm start

# Or run in-memory demo mode (no local MongoDB daemon required):
npm run demo
```
Backend API runs at `http://localhost:5000/api`.

### 2. Start Angular 10 Frontend
```bash
cd frontend
npm install
npm start
```
> The included `scripts/ng-cli.js` wrapper automatically configures `--openssl-legacy-provider` on Node.js 17+ while running directly on Node.js 14.

Frontend runs at `http://localhost:4200` and proxies `/api` requests to `http://localhost:5000` via `frontend/proxy.conf.json`.

### 3. Run Backend Tests
```bash
cd backend
# Unit & HTTP contract tests (no database daemon required):
npm run test:unit

# Full MongoDB integration tests (requires MongoDB / VC++ Redistributable on Windows for mongodb-memory-server):
npm run test:integration
```

---

## Demo Credentials (Auto-Seeded)

| Role | Email | Password |
|---|---|---|
| **Admin** | `admin@examportal.com` | `Admin@123` |
| **Candidate 1** | `candidate@examportal.com` | `Candidate@123` |
| **Candidate 2** | `priya@examportal.com` | `Candidate@123` |

---

## Documentation & Postman Collection
- MongoDB Collection Structure: [docs/mongodb-schema.md](docs/mongodb-schema.md)
- REST API Documentation: [docs/api-documentation.md](docs/api-documentation.md)
- Postman v2.1 Collection: [docs/postman_collection.json](docs/postman_collection.json)
