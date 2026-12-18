import { Component, OnInit } from '@angular/core';
import { FormArray, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminService } from '../../../core/services/admin.service';
import { AdminExam, AdminQuestion } from '../../../core/models/models';

@Component({
  selector: 'app-question-manager',
  templateUrl: './question-manager.component.html',
  styleUrls: ['./question-manager.component.scss']
})
export class QuestionManagerComponent implements OnInit {
  examId = '';
  exam: AdminExam | null = null;
  questions: AdminQuestion[] = [];
  loading = true;
  saving = false;
  editingQuestionId: string | null = null;
  error = '';
  successMsg = '';
  optionLabels = ['A', 'B', 'C', 'D'];

  questionForm: FormGroup;

  constructor(
    private route: ActivatedRoute,
    private fb: FormBuilder,
    private adminService: AdminService
  ) {
    this.questionForm = this.fb.group({
      text: ['', [Validators.required, Validators.minLength(5)]],
      options: this.fb.array([
        this.fb.control('', Validators.required),
        this.fb.control('', Validators.required),
        this.fb.control('', Validators.required),
        this.fb.control('', Validators.required)
      ]),
      correctOptionIndex: [0, [Validators.required, Validators.min(0), Validators.max(3)]],
      marks: [2, [Validators.required, Validators.min(1), Validators.max(100)]]
    });
  }

  get optionsArray(): FormArray {
    return this.questionForm.get('options') as FormArray;
  }

  ngOnInit(): void {
    this.examId = this.route.snapshot.paramMap.get('examId') || '';
    this.loadExamDetails();
  }

  loadExamDetails(): void {
    this.loading = true;
    this.error = '';
    this.adminService.getExamDetail(this.examId).subscribe({
      next: (data) => {
        this.exam = data.exam;
        this.questions = data.questions;
        this.loading = false;
      },
      error: (err) => {
        this.error = err?.error?.message || 'Failed to load examination questions.';
        this.loading = false;
      }
    });
  }

  startEdit(q: AdminQuestion): void {
    this.editingQuestionId = q.id;
    this.questionForm.patchValue({
      text: q.text,
      correctOptionIndex: q.correctOptionIndex,
      marks: q.marks
    });
    q.options.forEach((opt, idx) => {
      this.optionsArray.at(idx).setValue(opt);
    });
    this.error = '';
    this.successMsg = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  cancelEdit(): void {
    this.editingQuestionId = null;
    this.questionForm.reset({
      text: '',
      options: ['', '', '', ''],
      correctOptionIndex: 0,
      marks: 2
    });
  }

  saveQuestion(): void {
    if (this.questionForm.invalid) {
      this.questionForm.markAllAsTouched();
      return;
    }

    this.saving = true;
    this.error = '';
    this.successMsg = '';

    const val = this.questionForm.value;
    const payload = {
      text: val.text,
      options: val.options,
      correctOptionIndex: Number(val.correctOptionIndex),
      marks: Number(val.marks)
    };

    const req$ = this.editingQuestionId
      ? this.adminService.updateQuestion(this.editingQuestionId, payload)
      : this.adminService.addQuestion(this.examId, payload);

    req$.subscribe({
      next: () => {
        this.saving = false;
        this.successMsg = this.editingQuestionId ? 'Question updated.' : 'Question added.';
        this.cancelEdit();
        this.loadExamDetails();
      },
      error: (err) => {
        this.saving = false;
        this.error = err?.error?.message || 'Unable to save question.';
      }
    });
  }

  deleteQuestion(q: AdminQuestion): void {
    if (!confirm('Delete this question from the examination?')) return;

    this.adminService.deleteQuestion(q.id).subscribe({
      next: () => {
        this.successMsg = 'Question deleted.';
        this.loadExamDetails();
      },
      error: (err) => {
        this.error = err?.error?.message || 'Unable to delete question.';
      }
    });
  }
}
