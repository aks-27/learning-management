export type UserRole = 'candidate' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

export interface ExamResultSummary {
  totalQuestions: number;
  totalAttempted: number;
  totalUnanswered: number;
  totalCorrect: number;
  totalIncorrect: number;
  totalMarks: number;
  marksObtained: number;
  percentage: number;
  status: 'PASS' | 'FAIL';
  calculatedAt?: string;
}

export interface CandidateExamListItem {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  passingPercentage: number;
  questionCount: number;
  totalMarks: number;
  attempt: {
    attemptId: string;
    status: 'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED';
    isExpired: boolean;
    startedAt: string;
    expiresAt: string;
    submittedAt?: string;
    result?: ExamResultSummary | null;
  } | null;
}

export interface CandidateQuestion {
  id: string;
  questionNumber: number;
  text: string;
  options: string[];
  marks: number;
}

export interface ActiveAttemptState {
  attemptId: string;
  examId: string;
  examTitle: string;
  examDescription: string;
  durationMinutes: number;
  passingPercentage: number;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED';
  startedAt: string;
  expiresAt: string;
  serverTime: string;
  remainingSeconds: number;
  totalQuestions: number;
  lastQuestionIndex: number;
  questionsViewed: string[];
  questionTimeSpentMs: { [questionId: string]: number };
  answers: { [questionId: string]: number };
  questions: CandidateQuestion[];
}

export interface QuestionBreakdownItem {
  questionId: string;
  questionNumber: number;
  text: string;
  options: string[];
  correctOptionIndex: number;
  selectedOptionIndex: number | null;
  isViewed: boolean;
  isAttempted: boolean;
  isCorrect: boolean;
  marks: number;
  marksAwarded: number;
  timeSpentMs: number;
}

export interface AttemptResultDetail {
  attemptId: string;
  exam: {
    id: string;
    title: string;
    description: string;
    durationMinutes: number;
    passingPercentage: number;
  };
  candidate: {
    id: string;
    name: string;
    email: string;
  };
  status: 'SUBMITTED' | 'AUTO_SUBMITTED';
  startedAt: string;
  expiresAt: string;
  submittedAt: string;
  result: ExamResultSummary;
  questionBreakdown: QuestionBreakdownItem[];
}

export interface AdminExam {
  id: string;
  title: string;
  description: string;
  durationMinutes: number;
  passingPercentage: number;
  isPublished: boolean;
  questionCount?: number;
  totalMarks?: number;
  attemptCount?: number;
  submittedCount?: number;
  createdAt?: string;
}

export interface AdminQuestion {
  id: string;
  examId: string;
  order: number;
  text: string;
  options: string[];
  correctOptionIndex: number;
  marks: number;
}

export interface AdminResultRow {
  attemptId: string;
  candidate: { id: string; name: string; email: string } | null;
  exam: { id: string; title: string; passingPercentage: number } | null;
  status: 'IN_PROGRESS' | 'SUBMITTED' | 'AUTO_SUBMITTED';
  startedAt: string;
  expiresAt: string;
  submittedAt?: string;
  questionsViewedCount: number;
  totalQuestionsCount: number;
  result: ExamResultSummary | null;
}

export interface ActivityLogItem {
  id: string;
  eventType: string;
  questionId?: string | null;
  questionText?: string | null;
  questionNumber?: number | null;
  previousOptionIndex?: number | null;
  selectedOptionIndex?: number | null;
  timeSpentMs?: number | null;
  metadata?: Record<string, any>;
  timestamp: string;
}

export interface AttemptActivityReport {
  attemptId: string;
  candidate: { id: string; name: string; email: string } | null;
  exam: { id: string; title: string; durationMinutes: number; passingPercentage: number } | null;
  status: string;
  startedAt: string;
  expiresAt: string;
  submittedAt?: string;
  result: ExamResultSummary | null;
  questionActivitySummary: Array<{
    questionId: string;
    questionNumber: number;
    text: string;
    options: string[];
    correctOptionIndex: number;
    selectedOptionIndex: number | null;
    isViewed: boolean;
    isAttempted: boolean;
    isCorrect: boolean;
    marks: number;
    timeSpentMs: number;
    lastAnswerUpdatedAt?: string | null;
  }>;
  activityLogs: ActivityLogItem[];
}
