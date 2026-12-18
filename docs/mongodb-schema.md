# MongoDB Collection Structure

Database Name: `online_exam_portal` (MongoDB 4.x compatible, managed via Mongoose 6 ODM)

---

## 1. `users` Collection

Stores both Candidates and Administrators with bcrypt-hashed passwords.

| Field | Type | Constraints / Indexes | Description |
|---|---|---|---|
| `_id` | `ObjectId` | Primary Key | Unique user ID |
| `name` | `String` | Required, 2–100 chars | Full name |
| `email` | `String` | Required, Unique, Lowercase | Login email |
| `passwordHash` | `String` | Required, `select: false` | Bcrypt hash |
| `role` | `String` | Enum: `'candidate' \| 'admin'`, Indexed | Access role |
| `createdAt` | `Date` | Auto timestamp | Account creation time |
| `updatedAt` | `Date` | Auto timestamp | Last update time |

**Indexes:**
- `{ email: 1 }` (Unique)
- `{ role: 1 }`

---

## 2. `exams` Collection

Stores examination metadata. Business rule enforces `durationMinutes = 30`.

| Field | Type | Constraints / Indexes | Description |
|---|---|---|---|
| `_id` | `ObjectId` | Primary Key | Unique exam ID |
| `title` | `String` | Required, 3–150 chars | Examination title |
| `description` | `String` | Max 1000 chars | Examination instructions/overview |
| `durationMinutes` | `Number` | Immutable, strictly `30` | Enforced 30-minute duration |
| `passingPercentage` | `Number` | 1–100, default `40` | Minimum percentage for `PASS` |
| `isPublished` | `Boolean` | Default `false`, Indexed | Visibility to candidates |
| `createdBy` | `ObjectId` | Ref: `users` | Admin user who created the exam |
| `createdAt` | `Date` | Auto timestamp | Creation timestamp |
| `updatedAt` | `Date` | Auto timestamp | Last modification timestamp |

**Indexes:**
- `{ isPublished: 1 }`

---

## 3. `questions` Collection

Stores multiple-choice questions belonging to an exam. Each question has exactly 4 options.

| Field | Type | Constraints / Indexes | Description |
|---|---|---|---|
| `_id` | `ObjectId` | Primary Key | Unique question ID |
| `examId` | `ObjectId` | Ref: `exams`, Required, Indexed | Parent exam |
| `order` | `Number` | Min `1`, default `1` | Display order |
| `text` | `String` | Required, 5–2000 chars | Question prompt |
| `options` | `String[4]` | Exactly 4 non-empty strings | Multiple-choice options (A–D) |
| `correctOptionIndex` | `Number` | Integer `0..3`, Required | Index of correct option (stripped from candidate payloads) |
| `marks` | `Number` | Min `1`, Max `100`, default `1` | Marks awarded for correct answer |
| `createdAt` | `Date` | Auto timestamp | Creation timestamp |
| `updatedAt` | `Date` | Auto timestamp | Update timestamp |

**Indexes:**
- `{ examId: 1, order: 1, createdAt: 1 }`

---

## 4. `examattempts` Collection (`ExamAttempt`)

Tracks each candidate's examination session, authoritative backend timer bounds, saved answers, per-question time spent, and final calculated result.

| Field | Type | Constraints / Indexes | Description |
|---|---|---|---|
| `_id` | `ObjectId` | Primary Key | Unique attempt ID |
| `examId` | `ObjectId` | Ref: `exams`, Required | Exam taken |
| `candidateId` | `ObjectId` | Ref: `users`, Required | Candidate taking exam |
| `questionIds` | `ObjectId[]` | Ref: `questions` | Ordered snapshot of questions at start |
| `startedAt` | `Date` | Required | Server-side exam start timestamp |
| `expiresAt` | `Date` | Required (`startedAt + 30 min`) | Server-enforced hard deadline |
| `submittedAt` | `Date \| null` | Default `null` | Actual submission or expiry timestamp |
| `status` | `String` | `'IN_PROGRESS' \| 'SUBMITTED' \| 'AUTO_SUBMITTED'` | Lifecycle state |
| `answers` | `Array<{ questionId, selectedOptionIndex, updatedAt }>` | Default `[]` | Latest selected option per question |
| `questionsViewed` | `ObjectId[]` | Ref: `questions` | Deduplicated list of viewed questions |
| `questionTimeSpentMs` | `Map<String, Number>` | Default `{}` | Accumulated milliseconds per question ID |
| `lastQuestionIndex` | `Number` | Default `0` | Last active index (for page refresh recovery) |
| `result` | `Object \| null` | Calculated on backend | Contains `totalQuestions`, `totalAttempted`, `totalUnanswered`, `totalCorrect`, `totalIncorrect`, `totalMarks`, `marksObtained`, `percentage`, `status` (`PASS`/`FAIL`), `calculatedAt` |

**Indexes:**
- `{ examId: 1, candidateId: 1 }` (**Unique** — prevents duplicate exam attempts/submissions per candidate per exam)
- `{ status: 1 }`

---

## 5. `activitylogs` Collection (`ActivityLog`)

Append-only chronological audit trail of every candidate interaction during an examination.

| Field | Type | Constraints / Indexes | Description |
|---|---|---|---|
| `_id` | `ObjectId` | Primary Key | Unique event ID |
| `attemptId` | `ObjectId` | Ref: `examattempts`, Required, Indexed | Associated exam attempt |
| `examId` | `ObjectId` | Ref: `exams`, Required, Indexed | Associated exam |
| `candidateId` | `ObjectId` | Ref: `users`, Required, Indexed | Candidate performing the action |
| `eventType` | `String` | Enum: `'EXAM_STARTED'`, `'EXAM_RESUMED'`, `'QUESTION_VIEWED'`, `'ANSWER_SELECTED'`, `'ANSWER_CHANGED'`, `'TIME_SPENT_UPDATED'`, `'EXAM_SUBMITTED'`, `'EXAM_AUTO_SUBMITTED'` | Event classification |
| `questionId` | `ObjectId \| null` | Ref: `questions` | Relevant question (if applicable) |
| `questionNumber` | `Number \| null` | 1-based index | Question number at time of event |
| `previousOptionIndex` | `Number \| null` | `0..3` | Previous choice (on `ANSWER_CHANGED`) |
| `selectedOptionIndex` | `Number \| null` | `0..3` | Selected choice |
| `timeSpentMs` | `Number \| null` | Milliseconds | Time delta recorded with this event |
| `metadata` | `Mixed` | Default `{}` | Context (IP, user agent, remainingSeconds, reason, score snapshot) |
| `timestamp` | `Date` | Indexed | Server-side event timestamp |

**Indexes:**
- `{ attemptId: 1, timestamp: 1 }`
- `{ candidateId: 1, examId: 1, timestamp: 1 }`
