import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';
import {
  AdminExam,
  AdminQuestion,
  AdminResultRow,
  AttemptActivityReport
} from '../models/models';

@Injectable({ providedIn: 'root' })
export class AdminService {
  constructor(private http: HttpClient) {}

  getExams(): Observable<AdminExam[]> {
    return this.http
      .get<{ success: boolean; data: { exams: AdminExam[] } }>(`${environment.apiUrl}/admin/exams`)
      .pipe(map((res) => res.data.exams));
  }

  getExamDetail(examId: string): Observable<{ exam: AdminExam; questions: AdminQuestion[] }> {
    return this.http
      .get<{ success: boolean; data: { exam: AdminExam; questions: AdminQuestion[] } }>(
        `${environment.apiUrl}/admin/exams/${examId}`
      )
      .pipe(map((res) => res.data));
  }

  createExam(payload: {
    title: string;
    description: string;
    durationMinutes: number;
    passingPercentage: number;
    isPublished: boolean;
  }): Observable<AdminExam> {
    return this.http
      .post<{ success: boolean; data: { exam: AdminExam } }>(`${environment.apiUrl}/admin/exams`, payload)
      .pipe(map((res) => res.data.exam));
  }

  updateExam(examId: string, payload: Partial<AdminExam>): Observable<AdminExam> {
    return this.http
      .put<{ success: boolean; data: { exam: AdminExam } }>(`${environment.apiUrl}/admin/exams/${examId}`, payload)
      .pipe(map((res) => res.data.exam));
  }

  deleteExam(examId: string): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/admin/exams/${examId}`);
  }

  addQuestion(
    examId: string,
    payload: {
      text: string;
      options: string[];
      correctOptionIndex: number;
      marks: number;
      order?: number;
    }
  ): Observable<AdminQuestion> {
    return this.http
      .post<{ success: boolean; data: { question: AdminQuestion } }>(
        `${environment.apiUrl}/admin/exams/${examId}/questions`,
        payload
      )
      .pipe(map((res) => res.data.question));
  }

  updateQuestion(
    questionId: string,
    payload: {
      text: string;
      options: string[];
      correctOptionIndex: number;
      marks: number;
      order?: number;
    }
  ): Observable<AdminQuestion> {
    return this.http
      .put<{ success: boolean; data: { question: AdminQuestion } }>(
        `${environment.apiUrl}/admin/questions/${questionId}`,
        payload
      )
      .pipe(map((res) => res.data.question));
  }

  deleteQuestion(questionId: string): Observable<any> {
    return this.http.delete(`${environment.apiUrl}/admin/questions/${questionId}`);
  }

  getResults(filters?: { examId?: string; status?: string }): Observable<AdminResultRow[]> {
    let params = new HttpParams();
    if (filters?.examId) params = params.set('examId', filters.examId);
    if (filters?.status) params = params.set('status', filters.status);

    return this.http
      .get<{ success: boolean; data: { results: AdminResultRow[] } }>(`${environment.apiUrl}/admin/results`, {
        params
      })
      .pipe(map((res) => res.data.results));
  }

  getAttemptActivity(attemptId: string): Observable<AttemptActivityReport> {
    return this.http
      .get<{ success: boolean; data: AttemptActivityReport }>(
        `${environment.apiUrl}/admin/attempts/${attemptId}/activity`
      )
      .pipe(map((res) => res.data));
  }

  getCandidateHistory(candidateId: string): Observable<any> {
    return this.http
      .get<{ success: boolean; data: any }>(`${environment.apiUrl}/admin/candidates/${candidateId}/activity`)
      .pipe(map((res) => res.data));
  }
}
