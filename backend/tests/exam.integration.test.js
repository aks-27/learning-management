const { expect } = require('chai');
const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { connectDB, disconnectDB } = require('../src/config/db');
const { createApp } = require('../src/app');
const { seedDatabase } = require('../src/utils/seed');
const ExamAttempt = require('../src/models/ExamAttempt');
const { ActivityLog } = require('../src/models/ActivityLog');

describe('Online Examination Portal - Backend Integration Suite', function () {
  this.timeout(60000);

  let mongoServer = null;
  let app;
  let adminToken;
  let candidateToken;
  let secondCandidateToken;
  let createdExamId;
  let questionIds = [];

  before(async () => {
    const testUri = process.env.TEST_MONGODB_URI || 'mongodb://127.0.0.1:27017/online_exam_portal_test';
    try {
      await connectDB(testUri);
    } catch (_err) {
      mongoServer = await MongoMemoryServer.create({
        binary: { version: '4.4.18' }
      });
      await connectDB(mongoServer.getUri());
    }
    await mongoose.connection.dropDatabase();
    await seedDatabase({ force: true });
    app = createApp();
  });

  after(async () => {
    if (mongoose.connection.readyState === 1) {
      await mongoose.connection.dropDatabase();
    }
    await disconnectDB();
    if (mongoServer) {
      await mongoServer.stop();
    }
  });

  it('should authenticate seeded admin and candidate users via JWT', async () => {
    const adminRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@examportal.com', password: 'Admin@123' });

    expect(adminRes.status).to.equal(200);
    expect(adminRes.body.data.token).to.be.a('string');
    expect(adminRes.body.data.user.role).to.equal('admin');
    adminToken = adminRes.body.data.token;

    const candRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'candidate@examportal.com', password: 'Candidate@123' });

    expect(candRes.status).to.equal(200);
    expect(candRes.body.data.user.role).to.equal('candidate');
    candidateToken = candRes.body.data.token;

    const regRes = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test Candidate', email: 'testcand@examportal.com', password: 'Password123' });

    expect(regRes.status).to.equal(201);
    expect(regRes.body.data.user.role).to.equal('candidate');
    secondCandidateToken = regRes.body.data.token;
  });

  it('should enforce 30-minute duration rule and admin CRUD on exams and questions', async () => {
    // Reject non-30 minute duration
    const badExam = await request(app)
      .post('/api/admin/exams')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Invalid Duration Exam', durationMinutes: 45, passingPercentage: 50 });

    expect(badExam.status).to.equal(400);
    expect(badExam.body.code).to.equal('INVALID_DURATION');

    // Candidate cannot access admin routes
    const forbidden = await request(app)
      .post('/api/admin/exams')
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ title: 'Hack Exam' });
    expect(forbidden.status).to.equal(403);

    // Create valid 30-minute exam
    const examRes = await request(app)
      .post('/api/admin/exams')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Backend Verification Exam',
        description: 'Automated test exam',
        durationMinutes: 30,
        passingPercentage: 50,
        isPublished: false
      });

    expect(examRes.status).to.equal(201);
    expect(examRes.body.data.exam.durationMinutes).to.equal(30);
    createdExamId = examRes.body.data.exam.id;

    // Add 3 questions with 4 options each
    const qs = [
      {
        text: 'What is 2 + 2 in standard arithmetic?',
        options: ['3', '4', '5', '6'],
        correctOptionIndex: 1,
        marks: 2
      },
      {
        text: 'Which protocol is stateless by default?',
        options: ['FTP', 'HTTP', 'SSH', 'Telnet'],
        correctOptionIndex: 1,
        marks: 3
      },
      {
        text: 'Which database is document-oriented?',
        options: ['PostgreSQL', 'MySQL', 'MongoDB', 'SQLite'],
        correctOptionIndex: 2,
        marks: 5
      }
    ];

    for (const q of qs) {
      const qRes = await request(app)
        .post(`/api/admin/exams/${createdExamId}/questions`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(q);
      expect(qRes.status).to.equal(201);
      questionIds.push(qRes.body.data.question.id);
    }

    // Publish exam
    const pubRes = await request(app)
      .put(`/api/admin/exams/${createdExamId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isPublished: true });
    expect(pubRes.status).to.equal(200);
    expect(pubRes.body.data.exam.isPublished).to.equal(true);
  });

  it('should start exam, hide correct answers, track activities, support refresh resume, calculate result, and block duplicate submission', async () => {
    const startRes = await request(app)
      .post(`/api/attempts/start/${createdExamId}`)
      .set('Authorization', `Bearer ${candidateToken}`);

    expect(startRes.status).to.equal(201);
    const { attempt } = startRes.body.data;
    expect(attempt.durationMinutes).to.equal(30);
    expect(attempt.remainingSeconds).to.be.within(1790, 1800);
    expect(attempt.questions).to.have.length(3);
    expect(attempt.questions[0].correctOptionIndex).to.be.undefined;

    const attemptId = attempt.attemptId;

    // Select answer for Q1 (wrong initially: option 0), then change to correct (option 1)
    const sel1 = await request(app)
      .put(`/api/attempts/${attemptId}/answer`)
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ questionId: questionIds[0], selectedOptionIndex: 0, timeSpentDeltaMs: 4000 });
    expect(sel1.status).to.equal(200);

    const chg1 = await request(app)
      .put(`/api/attempts/${attemptId}/answer`)
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ questionId: questionIds[0], selectedOptionIndex: 1, timeSpentDeltaMs: 3000 });
    expect(chg1.status).to.equal(200);

    // Navigate to Q2 and select wrong answer (option 0)
    const view2 = await request(app)
      .post(`/api/attempts/${attemptId}/view`)
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({
        questionId: questionIds[1],
        questionIndex: 1,
        previousQuestionId: questionIds[0],
        timeSpentDeltaMs: 1000
      });
    expect(view2.status).to.equal(200);

    const sel2 = await request(app)
      .put(`/api/attempts/${attemptId}/answer`)
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ questionId: questionIds[1], selectedOptionIndex: 0, timeSpentDeltaMs: 5000 });
    expect(sel2.status).to.equal(200);

    // Simulate page refresh -> calling start or getState resumes existing attempt
    const resumeRes = await request(app)
      .post(`/api/attempts/start/${createdExamId}`)
      .set('Authorization', `Bearer ${candidateToken}`);
    expect(resumeRes.status).to.equal(200);
    expect(resumeRes.body.data.resumed).to.equal(true);
    expect(resumeRes.body.data.attempt.lastQuestionIndex).to.equal(1);
    expect(resumeRes.body.data.attempt.answers[questionIds[0]]).to.equal(1);
    expect(resumeRes.body.data.attempt.answers[questionIds[1]]).to.equal(0);

    // Leave Q3 unanswered; submit exam
    const submitRes = await request(app)
      .post(`/api/attempts/${attemptId}/submit`)
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ reason: 'MANUAL' });

    expect(submitRes.status).to.equal(200);
    const { result } = submitRes.body.data;
    expect(result.totalQuestions).to.equal(3);
    expect(result.totalAttempted).to.equal(2);
    expect(result.totalUnanswered).to.equal(1);
    expect(result.totalCorrect).to.equal(1);
    expect(result.totalIncorrect).to.equal(1);
    expect(result.totalMarks).to.equal(10);
    expect(result.marksObtained).to.equal(2);
    expect(result.percentage).to.equal(20);
    expect(result.status).to.equal('FAIL');

    // Duplicate submission must be rejected with 409
    const dupSubmit = await request(app)
      .post(`/api/attempts/${attemptId}/submit`)
      .set('Authorization', `Bearer ${candidateToken}`)
      .send({ reason: 'MANUAL' });
    expect(dupSubmit.status).to.equal(409);
    expect(dupSubmit.body.code).to.equal('ALREADY_SUBMITTED');

    // Restarting after submission must also be rejected with 409
    const restartAfterSubmit = await request(app)
      .post(`/api/attempts/start/${createdExamId}`)
      .set('Authorization', `Bearer ${candidateToken}`);
    expect(restartAfterSubmit.status).to.equal(409);

    // Admin inspects detailed activity logs
    const activityRes = await request(app)
      .get(`/api/admin/attempts/${attemptId}/activity`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(activityRes.status).to.equal(200);
    const eventTypes = activityRes.body.data.activityLogs.map((l) => l.eventType);
    expect(eventTypes).to.include.members([
      'EXAM_STARTED',
      'QUESTION_VIEWED',
      'ANSWER_SELECTED',
      'ANSWER_CHANGED',
      'EXAM_RESUMED',
      'EXAM_SUBMITTED'
    ]);
  });

  it('should auto-submit expired attempts on backend and block further answers', async () => {
    const startRes = await request(app)
      .post(`/api/attempts/start/${createdExamId}`)
      .set('Authorization', `Bearer ${secondCandidateToken}`);
    expect(startRes.status).to.equal(201);
    const attemptId = startRes.body.data.attempt.attemptId;

    // Answer Q3 correctly (5 marks) before timer expires
    await request(app)
      .put(`/api/attempts/${attemptId}/answer`)
      .set('Authorization', `Bearer ${secondCandidateToken}`)
      .send({ questionId: questionIds[2], selectedOptionIndex: 2, timeSpentDeltaMs: 6000 });

    // Force backend expiresAt into the past to simulate 30-minute timer expiry
    await ExamAttempt.updateOne(
      { _id: attemptId },
      { $set: { expiresAt: new Date(Date.now() - 5000) } }
    );

    // Attempt to save another answer after expiry -> rejected & auto-submitted
    const lateAnswer = await request(app)
      .put(`/api/attempts/${attemptId}/answer`)
      .set('Authorization', `Bearer ${secondCandidateToken}`)
      .send({ questionId: questionIds[0], selectedOptionIndex: 1 });
    expect(lateAnswer.status).to.equal(403);
    expect(lateAnswer.body.code).to.equal('EXAM_EXPIRED');

    // Result is calculated securely with status PASS (5/10 = 50% >= 50%)
    const resCheck = await request(app)
      .get(`/api/attempts/${attemptId}/result`)
      .set('Authorization', `Bearer ${secondCandidateToken}`);
    expect(resCheck.status).to.equal(200);
    expect(resCheck.body.data.status).to.equal('AUTO_SUBMITTED');
    expect(resCheck.body.data.result.marksObtained).to.equal(5);
    expect(resCheck.body.data.result.percentage).to.equal(50);
    expect(resCheck.body.data.result.status).to.equal('PASS');

    const logs = await ActivityLog.find({ attemptId }).lean();
    expect(logs.some((l) => l.eventType === 'EXAM_AUTO_SUBMITTED')).to.equal(true);
  });
});
