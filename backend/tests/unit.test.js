const { expect } = require('chai');
const request = require('supertest');
const mongoose = require('mongoose');
const { createApp } = require('../src/app');
const {
  computeRemainingSeconds,
  sanitizeTimeDeltaMs,
  calculateResult
} = require('../src/services/attemptService');
const { validateExamPayload, validateQuestionPayload } = require('../src/services/examService');

describe('Online Examination Portal - Unit & HTTP Contract Suite', () => {
  const app = createApp();

  describe('Business Rule Validations', () => {
    it('enforces exact 30-minute exam duration', () => {
      const valid = validateExamPayload({
        title: 'MEAN Stack Final',
        description: 'Timed exam',
        durationMinutes: 30,
        passingPercentage: 50,
        isPublished: true
      });
      expect(valid.durationMinutes).to.equal(30);

      expect(() =>
        validateExamPayload({
          title: 'Invalid Exam',
          durationMinutes: 45,
          passingPercentage: 50
        })
      ).to.throw(/30 minutes/);
    });

    it('validates 4 non-empty options, correctOptionIndex (0..3), and marks', () => {
      const q = validateQuestionPayload({
        text: 'Which protocol powers REST APIs?',
        options: ['FTP', 'HTTP', 'SMTP', 'SSH'],
        correctOptionIndex: 1,
        marks: 2
      });
      expect(q.options).to.have.length(4);
      expect(q.correctOptionIndex).to.equal(1);

      expect(() =>
        validateQuestionPayload({
          text: 'Incomplete options question',
          options: ['A', 'B', 'C'],
          correctOptionIndex: 0,
          marks: 1
        })
      ).to.throw(/exactly 4 options/);

      expect(() =>
        validateQuestionPayload({
          text: 'Out of range answer index',
          options: ['A', 'B', 'C', 'D'],
          correctOptionIndex: 4,
          marks: 1
        })
      ).to.throw(/between 0 and 3/);
    });
  });

  describe('Timer & Activity Sanitization', () => {
    it('computes remaining seconds accurately and clamps expired timers to 0', () => {
      const now = new Date('2026-01-01T10:00:00.000Z');
      const future = new Date('2026-01-01T10:30:00.000Z');
      const past = new Date('2026-01-01T09:55:00.000Z');

      expect(computeRemainingSeconds(future, now)).to.equal(1800);
      expect(computeRemainingSeconds(past, now)).to.equal(0);
    });

    it('sanitizes invalid, negative, and oversized time deltas', () => {
      expect(sanitizeTimeDeltaMs(-500)).to.equal(0);
      expect(sanitizeTimeDeltaMs('invalid')).to.equal(0);
      expect(sanitizeTimeDeltaMs(4520.6)).to.equal(4521);
      expect(sanitizeTimeDeltaMs(99999999)).to.equal(600000);
    });
  });

  describe('Backend Result Calculation', () => {
    const q1 = new mongoose.Types.ObjectId();
    const q2 = new mongoose.Types.ObjectId();
    const q3 = new mongoose.Types.ObjectId();
    const q4 = new mongoose.Types.ObjectId();

    const questions = [
      { _id: q1, correctOptionIndex: 1, marks: 2 },
      { _id: q2, correctOptionIndex: 2, marks: 3 },
      { _id: q3, correctOptionIndex: 0, marks: 5 },
      { _id: q4, correctOptionIndex: 3, marks: 2 }
    ];

    it('calculates PASS result with all 8 required metrics', () => {
      const attempt = {
        answers: [
          { questionId: q1, selectedOptionIndex: 1 }, // correct (+2)
          { questionId: q2, selectedOptionIndex: 0 }, // incorrect (0)
          { questionId: q3, selectedOptionIndex: 0 } // correct (+5)
          // q4 unanswered
        ]
      };
      const result = calculateResult(attempt, questions, { passingPercentage: 50 });

      expect(result.totalQuestions).to.equal(4);
      expect(result.totalAttempted).to.equal(3);
      expect(result.totalUnanswered).to.equal(1);
      expect(result.totalCorrect).to.equal(2);
      expect(result.totalIncorrect).to.equal(1);
      expect(result.totalMarks).to.equal(12);
      expect(result.marksObtained).to.equal(7);
      expect(result.percentage).to.equal(58.33);
      expect(result.status).to.equal('PASS');
    });

    it('calculates FAIL when percentage is below passingPercentage', () => {
      const attempt = {
        answers: [{ questionId: q1, selectedOptionIndex: 1 }]
      };
      const result = calculateResult(attempt, questions, { passingPercentage: 50 });
      expect(result.marksObtained).to.equal(2);
      expect(result.percentage).to.equal(16.67);
      expect(result.status).to.equal('FAIL');
    });
  });

  describe('Express API Security & Routing Contracts', () => {
    it('returns 200 OK from GET /api/health', async () => {
      const res = await request(app).get('/api/health');
      expect(res.status).to.equal(200);
      expect(res.body.success).to.equal(true);
      expect(res.body.status).to.equal('OK');
    });

    it('rejects unauthenticated requests to protected endpoints with 401', async () => {
      const [examsRes, attemptRes, adminRes] = await Promise.all([
        request(app).get('/api/exams'),
        request(app).get('/api/attempts/my/history'),
        request(app).get('/api/admin/exams')
      ]);

      expect(examsRes.status).to.equal(401);
      expect(attemptRes.status).to.equal(401);
      expect(adminRes.status).to.equal(401);
    });

    it('returns 404 ROUTE_NOT_FOUND for unknown API routes', async () => {
      const res = await request(app).get('/api/does-not-exist');
      expect(res.status).to.equal(404);
      expect(res.body.code).to.equal('ROUTE_NOT_FOUND');
    });
  });
});
