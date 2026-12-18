import { Component, OnInit } from '@angular/core';
import { AdminService } from '../../../core/services/admin.service';
import { AdminExam, AdminResultRow } from '../../../core/models/models';

@Component({
  selector: 'app-results-viewer',
  templateUrl: './results-viewer.component.html',
  styleUrls: ['./results-viewer.component.scss']
})
export class ResultsViewerComponent implements OnInit {
  exams: AdminExam[] = [];
  results: AdminResultRow[] = [];
  filteredResults: AdminResultRow[] = [];
  loading = true;
  error = '';

  selectedExamId = '';
  selectedStatus = '';
  searchText = '';

  constructor(private adminService: AdminService) {}

  ngOnInit(): void {
    this.adminService.getExams().subscribe({
      next: (exams) => {
        this.exams = exams;
      }
    });
    this.loadResults();
  }

  loadResults(): void {
    this.loading = true;
    this.error = '';

    this.adminService
      .getResults({
        examId: this.selectedExamId || undefined,
        status: this.selectedStatus || undefined
      })
      .subscribe({
        next: (rows) => {
          this.results = rows;
          this.applySearch();
          this.loading = false;
        },
        error: (err) => {
          this.error = err?.error?.message || 'Failed to load candidate results.';
          this.loading = false;
        }
      });
  }

  applySearch(): void {
    const q = this.searchText.trim().toLowerCase();
    if (!q) {
      this.filteredResults = this.results;
      return;
    }
    this.filteredResults = this.results.filter((r) => {
      const name = r.candidate?.name?.toLowerCase() || '';
      const email = r.candidate?.email?.toLowerCase() || '';
      const title = r.exam?.title?.toLowerCase() || '';
      return name.includes(q) || email.includes(q) || title.includes(q);
    });
  }
}
