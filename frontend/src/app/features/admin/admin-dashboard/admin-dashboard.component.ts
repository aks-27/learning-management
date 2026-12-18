import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { AdminService } from '../../../core/services/admin.service';
import { AdminExam } from '../../../core/models/models';

@Component({
  selector: 'app-admin-dashboard',
  templateUrl: './admin-dashboard.component.html',
  styleUrls: ['./admin-dashboard.component.scss']
})
export class AdminDashboardComponent implements OnInit {
  exams: AdminExam[] = [];
  loading = true;
  saving = false;
  showForm = false;
  editingExamId: string | null = null;
  error = '';
  successMsg = '';

  examForm: FormGroup;

  constructor(private fb: FormBuilder, private adminService: AdminService) {
    this.examForm = this.fb.group({
      title: ['', [Validators.required, Validators.minLength(3)]],
      description: [''],
      durationMinutes: [{ value: 30, disabled: true }],
      passingPercentage: [50, [Validators.required, Validators.min(1), Validators.max(100)]],
      isPublished: [false]
    });
  }

  ngOnInit(): void {
    this.loadExams();
  }

  loadExams(): void {
    this.loading = true;
    this.error = '';
    this.adminService.getExams().subscribe({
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

  openCreateForm(): void {
    this.editingExamId = null;
    this.examForm.reset({
      title: '',
      description: '',
      durationMinutes: 30,
      passingPercentage: 50,
      isPublished: false
    });
    this.showForm = true;
    this.error = '';
    this.successMsg = '';
  }

  openEditForm(exam: AdminExam): void {
    this.editingExamId = exam.id;
    this.examForm.reset({
      title: exam.title,
      description: exam.description,
      durationMinutes: 30,
      passingPercentage: exam.passingPercentage,
      isPublished: exam.isPublished
    });
    this.showForm = true;
    this.error = '';
    this.successMsg = '';
  }

  closeForm(): void {
    this.showForm = false;
    this.editingExamId = null;
  }

  saveExam(): void {
    if (this.examForm.invalid) {
      this.examForm.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.error = '';
    this.successMsg = '';

    const raw = this.examForm.getRawValue();
    const payload = {
      title: raw.title,
      description: raw.description,
      durationMinutes: 30,
      passingPercentage: Number(raw.passingPercentage),
      isPublished: Boolean(raw.isPublished)
    };

    const req$ = this.editingExamId
      ? this.adminService.updateExam(this.editingExamId, payload)
      : this.adminService.createExam(payload);

    req$.subscribe({
      next: () => {
        this.saving = false;
        this.showForm = false;
        this.successMsg = this.editingExamId
          ? 'Examination updated successfully.'
          : 'Examination created. Add questions before publishing.';
        this.editingExamId = null;
        this.loadExams();
      },
      error: (err) => {
        this.saving = false;
        this.error = err?.error?.message || 'Unable to save examination.';
      }
    });
  }

  togglePublish(exam: AdminExam): void {
    this.error = '';
    this.successMsg = '';
    this.adminService.updateExam(exam.id, { isPublished: !exam.isPublished }).subscribe({
      next: () => {
        this.successMsg = `Examination "${exam.title}" ${
          !exam.isPublished ? 'published' : 'unpublished'
        }.`;
        this.loadExams();
      },
      error: (err) => {
        this.error = err?.error?.message || 'Failed to update publication status.';
      }
    });
  }

  deleteExam(exam: AdminExam): void {
    if (!confirm(`Delete "${exam.title}" and all its questions & attempts? This cannot be undone.`)) {
      return;
    }

    this.adminService.deleteExam(exam.id).subscribe({
      next: () => {
        this.successMsg = `Examination "${exam.title}" deleted.`;
        this.loadExams();
      },
      error: (err) => {
        this.error = err?.error?.message || 'Failed to delete examination.';
      }
    });
  }
}
