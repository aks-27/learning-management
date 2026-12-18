import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ExamService } from '../../../core/services/exam.service';
import { CandidateExamListItem } from '../../../core/models/models';

@Component({
  selector: 'app-candidate-dashboard',
  templateUrl: './candidate-dashboard.component.html',
  styleUrls: ['./candidate-dashboard.component.scss']
})
export class CandidateDashboardComponent implements OnInit {
  exams: CandidateExamListItem[] = [];
  loading = true;
  startingExamId: string | null = null;
  error = '';

  constructor(private examService: ExamService, private router: Router) {}

  ngOnInit(): void {
    this.loadExams();
  }

  loadExams(): void {
    this.loading = true;
    this.error = '';
    this.examService.getPublishedExams().subscribe({
      next: (exams) => {
        this.exams = exams;
        this.loading = false;
      },
      error: (err) => {
        this.error = err?.error?.message || 'Failed to load examinations.';
        this.loading = false;
      }
    });
  }

  startOrResume(exam: CandidateExamListItem): void {
    this.startingExamId = exam.id;
    this.error = '';

    this.examService.startOrResumeAttempt(exam.id).subscribe({
      next: (res) => {
        this.startingExamId = null;
        if (res.expired) {
          this.router.navigate(['/candidate/result', res.attempt.attemptId]);
        } else {
          this.router.navigate(['/candidate/exam', res.attempt.attemptId]);
        }
      },
      error: (err) => {
        this.startingExamId = null;
        if (err?.status === 409 && err?.error?.details?.attemptId) {
          this.router.navigate(['/candidate/result', err.error.details.attemptId]);
          return;
        }
        this.error = err?.error?.message || 'Unable to start examination.';
      }
    });
  }

  viewResult(attemptId: string): void {
    this.router.navigate(['/candidate/result', attemptId]);
  }
}
