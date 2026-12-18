import { Component, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { AdminService } from '../../../core/services/admin.service';
import { AttemptActivityReport } from '../../../core/models/models';

@Component({
  selector: 'app-activity-log-viewer',
  templateUrl: './activity-log-viewer.component.html',
  styleUrls: ['./activity-log-viewer.component.scss']
})
export class ActivityLogViewerComponent implements OnInit {
  report: AttemptActivityReport | null = null;
  loading = true;
  error = '';
  optionLabels = ['A', 'B', 'C', 'D'];

  constructor(private route: ActivatedRoute, private adminService: AdminService) {}

  ngOnInit(): void {
    const attemptId = this.route.snapshot.paramMap.get('attemptId') || '';
    this.adminService.getAttemptActivity(attemptId).subscribe({
      next: (data) => {
        this.report = data;
        this.loading = false;
      },
      error: (err) => {
        this.error = err?.error?.message || 'Failed to load candidate activity log.';
        this.loading = false;
      }
    });
  }

  formatDuration(ms: number | null | undefined): string {
    const totalSec = Math.round(((ms || 0) as number) / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return mins > 0 ? `${mins}m ${secs}s` : `${secs}s`;
  }

  formatOption(idx: number | null | undefined): string {
    if (idx === null || idx === undefined) return '—';
    return `Option ${this.optionLabels[idx] || idx}`;
  }
}
