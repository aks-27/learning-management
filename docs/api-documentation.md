# REST API Documentation

Base URL: `http://localhost:5000/api`

All protected endpoints require the HTTP header:
`Authorization: Bearer <JWT_TOKEN>`

Standard Response Envelope:
```json
{
  "success": true,
  "data": { ... }
}
```
Standard Error Envelope:
```json
{
  "success": false,
  "code": "ERROR_CODE",
  "message": "Human-readable explanation"
}
```

---

## Health Check
- `GET /health` — Returns `{ status: "OK", serverTime }`.

## Authentication (`/auth`)
- `POST /auth/register` — Register a new candidate (`{ name, email, password }`). Returns `{ token, user }`.
- `POST /auth/login` — Authenticate candidate or admin (`{ email, password }`). Returns `{ token, user }`.
- `GET /auth/me` *(Auth)* — Returns current user profile.

## Candidate Examinations (`/exams`, `/attempts`)
- `GET /exams` *(Auth)* — List published examinations with question counts, total marks, and candidate's current/completed attempt status.
- `POST /attempts/start/:examId` *(Candidate)* — Start a 30-minute attempt or resume an active `IN_PROGRESS` attempt (page refresh/disconnect recovery). Auto-submits if expired; returns `409 Conflict` (`ALREADY_SUBMITTED`) if already completed.
- `GET /attempts/:attemptId` *(Candidate)* — Retrieve active attempt state, questions (without `correctOptionIndex`), saved answers, viewed questions, and server-authoritative `remainingSeconds`. Auto-submits if expired.
- `POST /attempts/:attemptId/view` *(Candidate)* — Record question view (`{ questionId, questionIndex, previousQuestionId, timeSpentDeltaMs }`). Flushes time spent on previous question and updates `lastQuestionIndex`.
- `PUT /attempts/:attemptId/answer` *(Candidate)* — Select or change an answer (`{ questionId, selectedOptionIndex, timeSpentDeltaMs }`). Logs `ANSWER_SELECTED` or `ANSWER_CHANGED`. Returns `403 EXAM_EXPIRED` if timer expired.
- `POST /attempts/:attemptId/activity` *(Candidate)* — Periodic / `beforeunload` time-spent flush (`{ questionId, timeSpentDeltaMs, currentQuestionIndex }`).
- `POST /attempts/:attemptId/submit` *(Candidate)* — Submit attempt (`{ reason: "MANUAL" | "TIMER_EXPIRED", finalTimeFlush }`). Atomically prevents duplicate submissions (`409 ALREADY_SUBMITTED`) and calculates final result securely on the backend.
- `GET /attempts/:attemptId/result` *(Candidate Owner or Admin)* — Returns detailed score metrics (`totalQuestions`, `totalAttempted`, `totalUnanswered`, `totalCorrect`, `totalIncorrect`, `totalMarks`, `marksObtained`, `percentage`, `status`) and question-by-question breakdown.
- `GET /attempts/my/history` *(Candidate)* — Lists candidate's examination history.

## Admin Panel (`/admin`) *(Requires `admin` role)*
- `GET /admin/exams` — List all exams (published and draft) with question & attempt counts.
- `POST /admin/exams` — Create exam (`{ title, description, durationMinutes: 30, passingPercentage, isPublished }`). Rejects any duration other than `30`.
- `GET /admin/exams/:examId` — Get exam details and all questions including `correctOptionIndex` and `marks`.
- `PUT /admin/exams/:examId` — Update exam settings or publish/unpublish (requires >= 1 question to publish).
- `DELETE /admin/exams/:examId` — Delete exam and cascade delete its questions, attempts, and activity logs.
- `POST /admin/exams/:examId/questions` — Add question (`{ text, options: [4 strings], correctOptionIndex: 0..3, marks }`).
- `PUT /admin/questions/:questionId` — Update question.
- `DELETE /admin/questions/:questionId` — Delete question.
- `GET /admin/results?examId=&status=` — View all candidate examination results, filterable by exam and status.
- `GET /admin/attempts/:attemptId/activity` — Detailed candidate activity report: timestamps, result metrics, per-question viewed/attempted/time-spent breakdown, and full chronological `ActivityLog` timeline.
- `GET /admin/candidates/:candidateId/activity` — Complete examination & activity history for a candidate across all exams.
