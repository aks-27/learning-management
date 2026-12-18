import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  ActiveAttemptState,
  AttemptResultDetail,
  CandidateExamListItem
} from '../models/models';

@Injectable({ providedIn: 'root' })
export class ExamService {
  constructor(private http: HttpClient) {}

  getPublishedExams(): Observable<CandidateExamListItem[]> {
    return this.http
      .get<{ success: boolean; data: { exams: CandidateExamListItem[] } }>(`${environment.apiUrl}/exams`)
      .pipe(map((res) => res.data.exams));
  }

  startOrResumeAttempt(
    examId: string
  ): Observable<{ expired: boolean; resumed: boolean; attempt: ActiveAttemptState }> {
    return this.http
      .post<{
        success: boolean;
        data: { expired: boolean; resumed: boolean; attempt: ActiveAttemptState };
      }>(`${environment.apiUrl}/attempts/start/${examId}`, {})
      .pipe(map((res) => res.data));
  }

  getAttemptState(
    attemptId: string
  ): Observable<{ expired: boolean; attempt: ActiveAttemptState }> {
    return this.http
      .get<{
        success: boolean;
        data: { expired: boolean; attempt: ActiveAttemptState };
      }>(`${environment.apiUrl}/attempts/${attemptId}`)
      .pipe(map((res) => res.data));
  }

  recordQuestionView(
    attemptId: string,
    payload: {
      questionId: string;
      questionIndex: number;
      previousQuestionId?: string | null;
      timeSpentDeltaMs?: number;
    }
  ): Observable<{ recorded: boolean; serverTime: string; remainingSeconds: number }> {
    return this.http
      .post<{
        success: boolean;
        data: { recorded: boolean; serverTime: string; remainingSeconds: number };
      }>(`${environment.apiUrl}/attempts/${attemptId}/view`, payload)
      .pipe(map((res) => res.data));
  }

  saveAnswer(
    attemptId: string,
    payload: {
      questionId: string;
      selectedOptionIndex: number;
      timeSpentDeltaMs?: number;
    }
  ): Observable<{ saved: boolean; serverTime: string; remainingSeconds: number }> {
    return this.http
      .put<{
        success: boolean;
        data: { saved: boolean; serverTime: string; remainingSeconds: number };
      }>(`${environment.apiUrl}/attempts/${attemptId}/answer`, payload)
      .pipe(map((res) => res.data));
  }

  flushActivityTime(
    attemptId: string,
    payload: {
      questionId: string;
      timeSpentDeltaMs: number;
      currentQuestionIndex: number;
    }
  ): Observable<{ expired: boolean; serverTime?: string; remainingSeconds?: number }> {
    return this.http
      .post<{
        success: boolean;
        data: { expired: boolean; serverTime?: string; remainingSeconds?: number };
      }>(`${environment.apiUrl}/attempts/${attemptId}/activity`, payload)
      .pipe(map((res) => res.data));
  }

  submitAttempt(
    attemptId: string,
    payload: {
      reason?: 'MANUAL' | 'TIMER_EXPIRED';
      finalTimeFlush?: { questionId: string; timeSpentDeltaMs: number } | null;
    }
  ): Observable<any> {
    return this.http
      .post<{ success: boolean; data: any }>(`${environment.apiUrl}/attempts/${attemptId}/submit`, payload)
      .pipe(map((res) => res.data));
  }

  getAttemptResult(attemptId: string): Observable<AttemptResultDetail> {
    return this.http
      .get<{ success: boolean; data: AttemptResultDetail }>(`${environment.apiUrl}/attempts/${attemptId}/result`)
      .pipe(map((res) => res.data));
  }

  getMyHistory(): Observable<any[]> {
    return this.http
      .get<{ success: boolean; data: { history: any[] } }>(`${environment.apiUrl}/attempts/my/history`)
      .pipe(map((res) => res.data.history));
  }
}
