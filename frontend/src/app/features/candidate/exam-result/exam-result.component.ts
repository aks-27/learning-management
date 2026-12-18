import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ExamService } from '../../../core/services/exam.service';
import { AttemptResultDetail } from '../../../core/models/models';

@Component({
  selector: 'app-exam-result',
  templateUrl: './exam-result.component.html',
  styleUrls: ['./exam-result.component.scss']
})
export class ExamResultComponent implements OnInit {
  detail: AttemptResultDetail | null = null;
  loading = true;
  error = '';
  optionLabels = ['A', 'B', 'C', 'D'];

  constructor(private route: ActivatedRoute, private examService: ExamService) {}

  ngOnInit(): void {
    const attemptId = this.route.snapshot.paramMap.get('attemptId');
    if (!attemptId) {
      this.error = 'Missing examination attempt ID.';
      this.loading = false;
      return;
    }

    this.examService.getAttemptResult(attemptId).subscribe({
      next: (data) => {
        this.detail = data;
        this.loading = false;
      },
      error: (err) => {
        this.error = err?.error?.message || 'Failed to load examination result.';
        this.loading = false;
      }
    });
  }

  formatDuration(ms: number): string {
    const totalSec = Math.round((ms || 0) / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  }
}
