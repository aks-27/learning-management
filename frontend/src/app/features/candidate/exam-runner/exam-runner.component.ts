import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription, interval } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ExamService } from '../../../core/services/exam.service';
import { ActiveAttemptState, CandidateQuestion } from '../../../core/models/models';
import { environment } from '../../../../environments/environment';

@Component({
  selector: 'app-exam-runner',
  templateUrl: './exam-runner.component.html',
  styleUrls: ['./exam-runner.component.scss']
})
export class ExamRunnerComponent implements OnInit, OnDestroy {
  attemptId = '';
  attempt: ActiveAttemptState | null = null;
  currentIndex = 0;
  answers: { [questionId: string]: number } = {};
  viewedSet = new Set<string>();
  optionLabels = ['A', 'B', 'C', 'D'];

  loading = true;
  submitting = false;
  savingAnswer = false;
  showConfirmModal = false;
  error = '';
  statusNotice = '';

  remainingSeconds = 1800;
  private expiresAtMs = 0;
  private serverOffsetMs = 0;
  private questionEnteredAtMs = Date.now();
  private timerSub: Subscription | null = null;
  private heartbeatSub: Subscription | null = null;
  private autoSubmitTriggered = false;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private examService: ExamService,
    private authService: AuthService
  ) {}

  ngOnInit(): void {
    this.attemptId = this.route.snapshot.paramMap.get('attemptId') || '';
    if (!this.attemptId) {
      this.error = 'Missing examination attempt ID.';
      this.loading = false;
      return;
    }

    this.loadAttemptState();
  }

  ngOnDestroy(): void {
    this.stopTimers();
    this.flushTimeWithKeepalive();
  }

  @HostListener('window:beforeunload')
  onBeforeUnload(): void {
    this.flushTimeWithKeepalive();
  }

  @HostListener('document:visibilitychange')
  onVisibilityChange(): void {
    if (document.visibilityState === 'hidden') {
      this.flushTimeWithKeepalive();
    } else if (document.visibilityState === 'visible' && this.attempt && !this.submitting) {
      this.syncStateWithServer();
    }
  }

  get currentQuestion(): CandidateQuestion | null {
    if (!this.attempt || !this.attempt.questions.length) return null;
    return this.attempt.questions[this.currentIndex] || null;
  }

  get answeredCount(): number {
    return Object.keys(this.answers).length;
  }

  get unansweredCount(): number {
    if (!this.attempt) return 0;
    return Math.max(0, this.attempt.questions.length - this.answeredCount);
  }

  get formattedTime(): string {
    const mins = Math.floor(this.remainingSeconds / 60);
    const secs = this.remainingSeconds % 60;
    const mm = mins < 10 ? `0${mins}` : `${mins}`;
    const ss = secs < 10 ? `0${secs}` : `${secs}`;
    return `${mm}:${ss}`;
  }

  loadAttemptState(): void {
    this.loading = true;
    this.error = '';

    this.examService.getAttemptState(this.attemptId).subscribe({
      next: (res) => {
        if (res.expired) {
          this.router.navigate(['/candidate/result', res.attempt.attemptId]);
          return;
        }

        this.attempt = res.attempt;
        this.answers = { ...(res.attempt.answers || {}) };
        this.viewedSet = new Set(res.attempt.questionsViewed || []);
        this.currentIndex = Math.min(
          res.attempt.lastQuestionIndex || 0,
          Math.max(0, res.attempt.questions.length - 1)
        );

        const q = this.currentQuestion;
        if (q) {
          this.viewedSet.add(q.id);
        }

        this.syncClock(res.attempt.serverTime, res.attempt.expiresAt, res.attempt.remainingSeconds);
        this.questionEnteredAtMs = Date.now();
        this.loading = false;
        this.startTimers();
      },
      error: (err) => {
        this.loading = false;
        if (err?.status === 403 && err?.error?.code === 'EXAM_EXPIRED') {
          this.router.navigate(['/candidate/result', this.attemptId]);
          return;
        }
        this.error = err?.error?.message || 'Unable to load examination session.';
      }
    });
  }

  private syncClock(serverTimeIso: string, expiresAtIso: string, remainingSec: number): void {
    this.expiresAtMs = new Date(expiresAtIso).getTime();
    const serverMs = new Date(serverTimeIso).getTime();
    this.serverOffsetMs = serverMs - Date.now();
    this.remainingSeconds = remainingSec;
  }

  private startTimers(): void {
    this.stopTimers();

    this.timerSub = interval(1000).subscribe(() => {
      if (!this.attempt || this.submitting) return;
      const estimatedServerNow = Date.now() + this.serverOffsetMs;
      const secs = Math.max(0, Math.floor((this.expiresAtMs - estimatedServerNow) / 1000));
      this.remainingSeconds = secs;

      if (secs <= 0 && !this.autoSubmitTriggered) {
        this.autoSubmitTriggered = true;
        this.executeSubmit('TIMER_EXPIRED');
      }
    });

    this.heartbeatSub = interval(15000).subscribe(() => {
      this.syncStateWithServer();
    });
  }

  private stopTimers(): void {
    if (this.timerSub) {
      this.timerSub.unsubscribe();
      this.timerSub = null;
    }
    if (this.heartbeatSub) {
      this.heartbeatSub.unsubscribe();
      this.heartbeatSub = null;
    }
  }

  private consumeQuestionElapsedMs(): number {
    const now = Date.now();
    const delta = Math.max(0, now - this.questionEnteredAtMs);
    this.questionEnteredAtMs = now;
    return delta;
  }

  private syncStateWithServer(): void {
    const q = this.currentQuestion;
    if (!q || this.submitting || this.autoSubmitTriggered) return;

    const deltaMs = this.consumeQuestionElapsedMs();
    this.examService
      .flushActivityTime(this.attemptId, {
        questionId: q.id,
        timeSpentDeltaMs: deltaMs,
        currentQuestionIndex: this.currentIndex
      })
      .subscribe({
        next: (res) => {
          if (res.expired) {
            this.stopTimers();
            this.router.navigate(['/candidate/result', this.attemptId]);
            return;
          }
          if (res.serverTime && typeof res.remainingSeconds === 'number') {
            this.syncClock(res.serverTime, this.attempt!.expiresAt, res.remainingSeconds);
          }
        },
        error: (err) => {
          if (err?.status === 403 && err?.error?.code === 'EXAM_EXPIRED') {
            this.stopTimers();
            this.router.navigate(['/candidate/result', this.attemptId]);
          }
        }
      });
  }

  selectOption(optionIndex: number): void {
    const q = this.currentQuestion;
    if (!q || this.submitting || this.remainingSeconds <= 0) return;

    const previousSelection = this.answers[q.id];
    this.answers[q.id] = optionIndex;
    this.viewedSet.add(q.id);
    this.savingAnswer = true;
    this.statusNotice = '';

    const deltaMs = this.consumeQuestionElapsedMs();
    this.examService
      .saveAnswer(this.attemptId, {
        questionId: q.id,
        selectedOptionIndex: optionIndex,
        timeSpentDeltaMs: deltaMs
      })
      .subscribe({
        next: (res) => {
          this.savingAnswer = false;
          this.statusNotice = previousSelection === undefined ? 'Answer saved' : 'Answer updated';
          if (res.serverTime && typeof res.remainingSeconds === 'number') {
            this.syncClock(res.serverTime, this.attempt!.expiresAt, res.remainingSeconds);
          }
        },
        error: (err) => {
          this.savingAnswer = false;
          if (err?.status === 403 && err?.error?.code === 'EXAM_EXPIRED') {
            this.stopTimers();
            this.router.navigate(['/candidate/result', this.attemptId]);
            return;
          }
          this.error = err?.error?.message || 'Failed to save answer. Please retry.';
        }
      });
  }

  goToQuestion(targetIndex: number): void {
    if (!this.attempt || this.submitting) return;
    if (targetIndex < 0 || targetIndex >= this.attempt.questions.length || targetIndex === this.currentIndex) {
      return;
    }

    const previousQuestion = this.currentQuestion;
    const deltaMs = this.consumeQuestionElapsedMs();

    this.currentIndex = targetIndex;
    this.statusNotice = '';
    const nextQuestion = this.currentQuestion;
    if (!nextQuestion) return;

    this.viewedSet.add(nextQuestion.id);

    this.examService
      .recordQuestionView(this.attemptId, {
        questionId: nextQuestion.id,
        questionIndex: targetIndex,
        previousQuestionId: previousQuestion ? previousQuestion.id : null,
        timeSpentDeltaMs: deltaMs
      })
      .subscribe({
        next: (res) => {
          if (res.serverTime && typeof res.remainingSeconds === 'number') {
            this.syncClock(res.serverTime, this.attempt!.expiresAt, res.remainingSeconds);
          }
        },
        error: (err) => {
          if (err?.status === 403 && err?.error?.code === 'EXAM_EXPIRED') {
            this.stopTimers();
            this.router.navigate(['/candidate/result', this.attemptId]);
          }
        }
      });
  }

  previousQuestion(): void {
    this.goToQuestion(this.currentIndex - 1);
  }

  nextQuestion(): void {
    this.goToQuestion(this.currentIndex + 1);
  }

  openSubmitConfirm(): void {
    if (this.submitting) return;
    this.showConfirmModal = true;
  }

  cancelSubmit(): void {
    this.showConfirmModal = false;
  }

  confirmSubmit(): void {
    this.showConfirmModal = false;
    this.executeSubmit('MANUAL');
  }

  private executeSubmit(reason: 'MANUAL' | 'TIMER_EXPIRED'): void {
    if (this.submitting) return;
    this.submitting = true;
    this.stopTimers();

    const q = this.currentQuestion;
    const finalTimeFlush = q
      ? {
          questionId: q.id,
          timeSpentDeltaMs: this.consumeQuestionElapsedMs()
        }
      : null;

    this.examService.submitAttempt(this.attemptId, { reason, finalTimeFlush }).subscribe({
      next: () => {
        this.router.navigate(['/candidate/result', this.attemptId]);
      },
      error: (err) => {
        if (err?.status === 409 && err?.error?.code === 'ALREADY_SUBMITTED') {
          this.router.navigate(['/candidate/result', this.attemptId]);
          return;
        }
        this.submitting = false;
        this.error = err?.error?.message || 'Submission failed. Please try again.';
      }
    });
  }

  private flushTimeWithKeepalive(): void {
    const q = this.currentQuestion;
    const token = this.authService.token;
    if (!q || !token || !this.attemptId || this.submitting || this.autoSubmitTriggered) return;

    const deltaMs = this.consumeQuestionElapsedMs();
    if (deltaMs <= 0) return;

    try {
      fetch(`${environment.apiUrl}/attempts/${this.attemptId}/activity`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({
          questionId: q.id,
          timeSpentDeltaMs: deltaMs,
          currentQuestionIndex: this.currentIndex
        }),
        keepalive: true
      }).catch(() => {});
    } catch {
      // Ignore keepalive errors on unload
    }
  }
}
