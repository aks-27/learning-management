const Exam = require('../models/Exam');
const Question = require('../models/Question');
const ExamAttempt = require('../models/ExamAttempt');
const { EXAM_DURATION_MS } = require('../config/env');
const { AppError } = require('../middleware/errorHandler');
const { assertValidObjectId } = require('../middleware/validate');
const { logActivity, getAttemptActivities, getCandidateActivities } = require('./activityService');

function computeRemainingSeconds(expiresAt, now = new Date()) {
  const diffMs = new Date(expiresAt).getTime() - now.getTime();
  return Math.max(0, Math.floor(diffMs / 1000));
}

function sanitizeTimeDeltaMs(deltaMs) {
  const n = Number(deltaMs);
  if (!Number.isFinite(n) || n <= 0) return 0;
  // Cap any single delta payload to 10 minutes (600,000 ms) to guard against client anomalies
  return Math.min(Math.round(n), 600000);
}

function mapToPlainObject(mapOrObj) {
  if (!mapOrObj) return {};
  if (mapOrObj instanceof Map) {
    return Object.fromEntries(mapOrObj.entries());
  }
  return { ...mapOrObj };
}

function calculateResult(attempt, questions, exam) {
  const answerMap = new Map(
    (attempt.answers || []).map((a) => [a.questionId.toString(), a.selectedOptionIndex])
  );

  let totalQuestions = questions.length;
  let totalAttempted = 0;
  let totalCorrect = 0;
  let totalIncorrect = 0;
  let totalMarks = 0;
  let marksObtained = 0;

  for (const q of questions) {
    totalMarks += q.marks;
    const selected = answerMap.get(q._id.toString());
    if (selected !== undefined && selected !== null) {
      totalAttempted += 1;
      if (selected === q.correctOptionIndex) {
        totalCorrect += 1;
        marksObtained += q.marks;
      } else {
        totalIncorrect += 1;
      }
    }
  }

  const totalUnanswered = totalQuestions - totalAttempted;
  const percentage = totalMarks > 0 ? Number(((marksObtained / totalMarks) * 100).toFixed(2)) : 0;
  const status = percentage >= exam.passingPercentage ? 'PASS' : 'FAIL';

  return {
    totalQuestions,
    totalAttempted,
    totalUnanswered,
    totalCorrect,
    totalIncorrect,
    totalMarks,
    marksObtained,
    percentage,
    status,
    calculatedAt: new Date()
  };
}

async function loadOrderedQuestionsForAttempt(attempt) {
  const questions = await Question.find({ _id: { $in: attempt.questionIds } }).lean();
  const byId = new Map(questions.map((q) => [q._id.toString(), q]));
  return attempt.questionIds
    .map((id) => byId.get(id.toString()))
    .filter(Boolean);
}

function formatQuestionForCandidate(q, index) {
  return {
    id: q._id.toString(),
    questionNumber: index + 1,
    text: q.text,
    options: q.options,
    marks: q.marks
  };
}

function formatActiveAttemptPayload(attempt, exam, questions, now = new Date()) {
  const answerMap = {};
  for (const a of attempt.answers || []) {
    answerMap[a.questionId.toString()] = a.selectedOptionIndex;
  }

  return {
    attemptId: attempt._id.toString(),
    examId: exam._id.toString(),
    examTitle: exam.title,
    examDescription: exam.description,
    durationMinutes: exam.durationMinutes,
    passingPercentage: exam.passingPercentage,
    status: attempt.status,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    serverTime: now,
    remainingSeconds: computeRemainingSeconds(attempt.expiresAt, now),
    totalQuestions: questions.length,
    lastQuestionIndex: attempt.lastQuestionIndex || 0,
    questionsViewed: (attempt.questionsViewed || []).map((id) => id.toString()),
    questionTimeSpentMs: mapToPlainObject(attempt.questionTimeSpentMs),
    answers: answerMap,
    questions: questions.map((q, idx) => formatQuestionForCandidate(q, idx))
  };
}

async function finalizeAttempt(attempt, { reason = 'MANUAL', finalStatus = 'SUBMITTED', submittedAt = new Date() } = {}) {
  const [exam, questions] = await Promise.all([
    Exam.findById(attempt.examId).lean(),
    loadOrderedQuestionsForAttempt(attempt)
  ]);

  if (!exam) {
    throw new AppError('Associated examination not found', 404, 'EXAM_NOT_FOUND');
  }

  const result = calculateResult(attempt, questions, exam);

  const updated = await ExamAttempt.findOneAndUpdate(
    { _id: attempt._id, status: 'IN_PROGRESS' },
    {
      $set: {
        status: finalStatus,
        submittedAt,
        result
      }
    },
    { new: true }
  );

  if (!updated) {
    return null;
  }

  const eventType = finalStatus === 'AUTO_SUBMITTED' ? 'EXAM_AUTO_SUBMITTED' : 'EXAM_SUBMITTED';
  await logActivity({
    attemptId: updated._id,
    examId: updated.examId,
    candidateId: updated.candidateId,
    eventType,
    timestamp: submittedAt,
    metadata: {
      reason,
      totalQuestions: result.totalQuestions,
      totalAttempted: result.totalAttempted,
      totalUnanswered: result.totalUnanswered,
      marksObtained: result.marksObtained,
      percentage: result.percentage,
      status: result.status
    }
  });

  return { updated, exam, questions };
}

async function startOrResumeAttempt(examId, candidateId, clientInfo = {}) {
  assertValidObjectId(examId, 'examId');

  const exam = await Exam.findById(examId).lean();
  if (!exam || !exam.isPublished) {
    throw new AppError('Published examination not found', 404, 'EXAM_NOT_FOUND');
  }

  const orderedQuestions = await Question.find({ examId }).sort({ order: 1, createdAt: 1 }).lean();
  if (orderedQuestions.length === 0) {
    throw new AppError('This examination has no questions configured yet', 400, 'NO_QUESTIONS');
  }

  let attempt = await ExamAttempt.findOne({ examId, candidateId });
  const now = new Date();

  if (attempt) {
    if (attempt.status !== 'IN_PROGRESS') {
      throw new AppError('You have already completed and submitted this examination', 409, 'ALREADY_SUBMITTED', {
        attemptId: attempt._id.toString(),
        status: attempt.status,
        submittedAt: attempt.submittedAt,
        result: attempt.result
      });
    }

    if (now.getTime() >= attempt.expiresAt.getTime()) {
      const finalized = await finalizeAttempt(attempt, {
        reason: 'DISCONNECT_EXPIRY',
        finalStatus: 'AUTO_SUBMITTED',
        submittedAt: attempt.expiresAt
      });
      const finalAttempt = finalized ? finalized.updated : await ExamAttempt.findById(attempt._id);
      return {
        expired: true,
        resumed: true,
        attempt: {
          attemptId: finalAttempt._id.toString(),
          examId: exam._id.toString(),
          status: finalAttempt.status,
          submittedAt: finalAttempt.submittedAt,
          result: finalAttempt.result
        }
      };
    }

    const questions = await loadOrderedQuestionsForAttempt(attempt);
    await logActivity({
      attemptId: attempt._id,
      examId: attempt.examId,
      candidateId,
      eventType: 'EXAM_RESUMED',
      timestamp: now,
      metadata: {
        remainingSeconds: computeRemainingSeconds(attempt.expiresAt, now),
        lastQuestionIndex: attempt.lastQuestionIndex || 0,
        ipAddress: clientInfo.ipAddress || null
      }
    });

    return {
      expired: false,
      resumed: true,
      attempt: formatActiveAttemptPayload(attempt, exam, questions, now)
    };
  }

  const startedAt = now;
  const expiresAt = new Date(startedAt.getTime() + EXAM_DURATION_MS);
  const firstQuestion = orderedQuestions[0];

  try {
    attempt = await ExamAttempt.create({
      examId,
      candidateId,
      questionIds: orderedQuestions.map((q) => q._id),
      startedAt,
      expiresAt,
      status: 'IN_PROGRESS',
      answers: [],
      questionsViewed: [firstQuestion._id],
      questionTimeSpentMs: {},
      lastQuestionIndex: 0
    });
  } catch (err) {
    if (err.code === 11000) {
      return startOrResumeAttempt(examId, candidateId, clientInfo);
    }
    throw err;
  }

  await logActivity({
    attemptId: attempt._id,
    examId: exam._id,
    candidateId,
    eventType: 'EXAM_STARTED',
    timestamp: startedAt,
    metadata: {
      expiresAt,
      durationMinutes: exam.durationMinutes,
      totalQuestions: orderedQuestions.length,
      ipAddress: clientInfo.ipAddress || null,
      userAgent: clientInfo.userAgent || null
    }
  });

  await logActivity({
    attemptId: attempt._id,
    examId: exam._id,
    candidateId,
    eventType: 'QUESTION_VIEWED',
    questionId: firstQuestion._id,
    questionNumber: 1,
    timestamp: startedAt,
    metadata: { initialView: true }
  });

  return {
    expired: false,
    resumed: false,
    attempt: formatActiveAttemptPayload(attempt, exam, orderedQuestions, startedAt)
  };
}

async function getOwnedInProgressOrCheckExpiry(attemptId, candidateId) {
  assertValidObjectId(attemptId, 'attemptId');
  const attempt = await ExamAttempt.findById(attemptId);
  if (!attempt) {
    throw new AppError('Examination attempt not found', 404, 'ATTEMPT_NOT_FOUND');
  }
  if (attempt.candidateId.toString() !== candidateId.toString()) {
    throw new AppError('You are not authorized to access this examination attempt', 403, 'FORBIDDEN');
  }

  const now = new Date();
  if (attempt.status !== 'IN_PROGRESS') {
    return { attempt, active: false, alreadySubmitted: true, now };
  }

  if (now.getTime() >= attempt.expiresAt.getTime()) {
    const finalized = await finalizeAttempt(attempt, {
      reason: 'TIMER_EXPIRED',
      finalStatus: 'AUTO_SUBMITTED',
      submittedAt: attempt.expiresAt
    });
    const finalAttempt = finalized ? finalized.updated : await ExamAttempt.findById(attempt._id);
    return { attempt: finalAttempt, active: false, expiredNow: true, now };
  }

  return { attempt, active: true, now };
}

async function getAttemptState(attemptId, candidateId) {
  const { attempt, active, now } = await getOwnedInProgressOrCheckExpiry(attemptId, candidateId);
  if (!active) {
    return {
      expired: true,
      attempt: {
        attemptId: attempt._id.toString(),
        examId: attempt.examId.toString(),
        status: attempt.status,
        submittedAt: attempt.submittedAt,
        result: attempt.result
      }
    };
  }

  const [exam, questions] = await Promise.all([
    Exam.findById(attempt.examId).lean(),
    loadOrderedQuestionsForAttempt(attempt)
  ]);

  return {
    expired: false,
    attempt: formatActiveAttemptPayload(attempt, exam, questions, now)
  };
}

async function applyTimeDelta(attemptId, questionId, deltaMs) {
  const safeDelta = sanitizeTimeDeltaMs(deltaMs);
  if (!questionId || safeDelta <= 0) return;

  await ExamAttempt.updateOne(
    { _id: attemptId, status: 'IN_PROGRESS' },
    { $inc: { [`questionTimeSpentMs.${questionId.toString()}`]: safeDelta } }
  );
}

async function recordQuestionView(attemptId, candidateId, payload) {
  const { attempt, active, now } = await getOwnedInProgressOrCheckExpiry(attemptId, candidateId);
  if (!active) {
    throw new AppError('Examination time has expired and your attempt was submitted', 403, 'EXAM_EXPIRED', {
      attemptId: attempt._id.toString(),
      status: attempt.status,
      result: attempt.result
    });
  }

  const { questionId, questionIndex, previousQuestionId, timeSpentDeltaMs } = payload;
  assertValidObjectId(questionId, 'questionId');

  const qIndex = attempt.questionIds.findIndex((id) => id.toString() === questionId);
  if (qIndex === -1) {
    throw new AppError('Question does not belong to this examination attempt', 400, 'INVALID_QUESTION');
  }

  let flushedMs = 0;
  if (previousQuestionId && attempt.questionIds.some((id) => id.toString() === previousQuestionId)) {
    flushedMs = sanitizeTimeDeltaMs(timeSpentDeltaMs);
    if (flushedMs > 0) {
      await applyTimeDelta(attempt._id, previousQuestionId, flushedMs);
    }
  }

  const targetIndex =
    Number.isInteger(Number(questionIndex)) && Number(questionIndex) >= 0 ? Number(questionIndex) : qIndex;

  await ExamAttempt.updateOne(
    { _id: attempt._id, status: 'IN_PROGRESS' },
    {
      $addToSet: { questionsViewed: questionId },
      $set: { lastQuestionIndex: targetIndex }
    }
  );

  await logActivity({
    attemptId: attempt._id,
    examId: attempt.examId,
    candidateId,
    eventType: 'QUESTION_VIEWED',
    questionId,
    questionNumber: qIndex + 1,
    timeSpentMs: flushedMs > 0 ? flushedMs : null,
    timestamp: now,
    metadata: {
      previousQuestionId: previousQuestionId || null,
      timeSpentOnPreviousMs: flushedMs
    }
  });

  return {
    recorded: true,
    serverTime: now,
    remainingSeconds: computeRemainingSeconds(attempt.expiresAt, now)
  };
}

async function saveAnswer(attemptId, candidateId, payload) {
  const { attempt, active, now } = await getOwnedInProgressOrCheckExpiry(attemptId, candidateId);
  if (!active) {
    throw new AppError('Examination time has expired and your attempt was submitted', 403, 'EXAM_EXPIRED', {
      attemptId: attempt._id.toString(),
      status: attempt.status,
      result: attempt.result
    });
  }

  const { questionId, selectedOptionIndex, timeSpentDeltaMs } = payload;
  assertValidObjectId(questionId, 'questionId');

  const qIndex = attempt.questionIds.findIndex((id) => id.toString() === questionId);
  if (qIndex === -1) {
    throw new AppError('Question does not belong to this examination attempt', 400, 'INVALID_QUESTION');
  }

  const optIndex = Number(selectedOptionIndex);
  if (!Number.isInteger(optIndex) || optIndex < 0 || optIndex > 3) {
    throw new AppError('selectedOptionIndex must be an integer between 0 and 3', 400, 'VALIDATION_ERROR');
  }

  const flushedMs = sanitizeTimeDeltaMs(timeSpentDeltaMs);
  if (flushedMs > 0) {
    await applyTimeDelta(attempt._id, questionId, flushedMs);
  }

  const existingAnswer = (attempt.answers || []).find((a) => a.questionId.toString() === questionId);
  const previousOptionIndex = existingAnswer ? existingAnswer.selectedOptionIndex : null;

  if (existingAnswer) {
    if (existingAnswer.selectedOptionIndex !== optIndex) {
      await ExamAttempt.updateOne(
        { _id: attempt._id, status: 'IN_PROGRESS', 'answers.questionId': questionId },
        {
          $set: {
            'answers.$.selectedOptionIndex': optIndex,
            'answers.$.updatedAt': now
          },
          $addToSet: { questionsViewed: questionId }
        }
      );

      await logActivity({
        attemptId: attempt._id,
        examId: attempt.examId,
        candidateId,
        eventType: 'ANSWER_CHANGED',
        questionId,
        questionNumber: qIndex + 1,
        previousOptionIndex,
        selectedOptionIndex: optIndex,
        timeSpentMs: flushedMs > 0 ? flushedMs : null,
        timestamp: now
      });
    }
  } else {
    await ExamAttempt.updateOne(
      { _id: attempt._id, status: 'IN_PROGRESS' },
      {
        $push: {
          answers: {
            questionId,
            selectedOptionIndex: optIndex,
            updatedAt: now
          }
        },
        $addToSet: { questionsViewed: questionId }
      }
    );

    await logActivity({
      attemptId: attempt._id,
      examId: attempt.examId,
      candidateId,
      eventType: 'ANSWER_SELECTED',
      questionId,
      questionNumber: qIndex + 1,
      previousOptionIndex: null,
      selectedOptionIndex: optIndex,
      timeSpentMs: flushedMs > 0 ? flushedMs : null,
      timestamp: now
    });
  }

  return {
    saved: true,
    questionId,
    selectedOptionIndex: optIndex,
    previousOptionIndex,
    serverTime: now,
    remainingSeconds: computeRemainingSeconds(attempt.expiresAt, now)
  };
}

async function flushActivityTime(attemptId, candidateId, payload) {
  const { attempt, active, now } = await getOwnedInProgressOrCheckExpiry(attemptId, candidateId);
  if (!active) {
    return {
      expired: true,
      attemptId: attempt._id.toString(),
      status: attempt.status,
      result: attempt.result
    };
  }

  const { questionId, timeSpentDeltaMs, currentQuestionIndex } = payload || {};
  const flushedMs = sanitizeTimeDeltaMs(timeSpentDeltaMs);

  if (questionId && attempt.questionIds.some((id) => id.toString() === questionId) && flushedMs > 0) {
    await applyTimeDelta(attempt._id, questionId, flushedMs);
  }

  if (Number.isInteger(Number(currentQuestionIndex)) && Number(currentQuestionIndex) >= 0) {
    await ExamAttempt.updateOne(
      { _id: attempt._id, status: 'IN_PROGRESS' },
      { $set: { lastQuestionIndex: Number(currentQuestionIndex) } }
    );
  }

  return {
    expired: false,
    serverTime: now,
    remainingSeconds: computeRemainingSeconds(attempt.expiresAt, now)
  };
}

async function submitAttempt(attemptId, candidateId, payload = {}) {
  assertValidObjectId(attemptId, 'attemptId');
  const attempt = await ExamAttempt.findById(attemptId);
  if (!attempt) {
    throw new AppError('Examination attempt not found', 404, 'ATTEMPT_NOT_FOUND');
  }
  if (attempt.candidateId.toString() !== candidateId.toString()) {
    throw new AppError('You are not authorized to submit this examination', 403, 'FORBIDDEN');
  }

  if (attempt.status !== 'IN_PROGRESS') {
    throw new AppError('Duplicate submission rejected: examination has already been submitted', 409, 'ALREADY_SUBMITTED', {
      attemptId: attempt._id.toString(),
      status: attempt.status,
      submittedAt: attempt.submittedAt,
      result: attempt.result
    });
  }

  const { reason = 'MANUAL', finalTimeFlush = null } = payload;

  if (finalTimeFlush && finalTimeFlush.questionId) {
    const qid = finalTimeFlush.questionId;
    if (attempt.questionIds.some((id) => id.toString() === qid)) {
      const safeDelta = sanitizeTimeDeltaMs(finalTimeFlush.timeSpentDeltaMs);
      if (safeDelta > 0) {
        await applyTimeDelta(attempt._id, qid, safeDelta);
      }
    }
  }

  // Re-read attempt to include the latest flushed answers & times
  const freshAttempt = await ExamAttempt.findById(attempt._id);
  const now = new Date();
  const isExpired = now.getTime() >= freshAttempt.expiresAt.getTime();
  const isAuto = reason === 'TIMER_EXPIRED' || isExpired;
  const finalStatus = isAuto ? 'AUTO_SUBMITTED' : 'SUBMITTED';
  const submittedAt = isExpired ? freshAttempt.expiresAt : now;

  const finalized = await finalizeAttempt(freshAttempt, {
    reason: isAuto ? 'TIMER_EXPIRED' : 'MANUAL',
    finalStatus,
    submittedAt
  });

  if (!finalized) {
    throw new AppError('Duplicate submission rejected: examination has already been submitted', 409, 'ALREADY_SUBMITTED');
  }

  return {
    attemptId: finalized.updated._id.toString(),
    examId: finalized.exam._id.toString(),
    examTitle: finalized.exam.title,
    status: finalized.updated.status,
    startedAt: finalized.updated.startedAt,
    expiresAt: finalized.updated.expiresAt,
    submittedAt: finalized.updated.submittedAt,
    passingPercentage: finalized.exam.passingPercentage,
    result: finalized.updated.result
  };
}

async function getAttemptResult(attemptId, requesterUser) {
  assertValidObjectId(attemptId, 'attemptId');
  const attempt = await ExamAttempt.findById(attemptId)
    .populate('candidateId', 'name email')
    .populate('examId', 'title description durationMinutes passingPercentage')
    .lean();

  if (!attempt) {
    throw new AppError('Examination attempt not found', 404, 'ATTEMPT_NOT_FOUND');
  }

  const isOwner = attempt.candidateId._id.toString() === requesterUser._id.toString();
  if (!isOwner && requesterUser.role !== 'admin') {
    throw new AppError('You are not authorized to view this result', 403, 'FORBIDDEN');
  }

  // If still in progress and expired, auto-finalize first so candidate sees final result
  if (attempt.status === 'IN_PROGRESS') {
    if (Date.now() >= new Date(attempt.expiresAt).getTime()) {
      const attemptDoc = await ExamAttempt.findById(attemptId);
      await finalizeAttempt(attemptDoc, {
        reason: 'DISCONNECT_EXPIRY',
        finalStatus: 'AUTO_SUBMITTED',
        submittedAt: attemptDoc.expiresAt
      });
      return getAttemptResult(attemptId, requesterUser);
    }
    throw new AppError('Examination is still in progress. Submit first to view results.', 400, 'EXAM_IN_PROGRESS');
  }

  const questions = await loadOrderedQuestionsForAttempt(attempt);
  const answerMap = new Map(
    (attempt.answers || []).map((a) => [a.questionId.toString(), a])
  );
  const viewedSet = new Set((attempt.questionsViewed || []).map((id) => id.toString()));
  const timeSpentObj = mapToPlainObject(attempt.questionTimeSpentMs);

  const questionBreakdown = questions.map((q, idx) => {
    const qid = q._id.toString();
    const ans = answerMap.get(qid);
    const selectedOptionIndex = ans ? ans.selectedOptionIndex : null;
    const isAttempted = selectedOptionIndex !== null && selectedOptionIndex !== undefined;
    const isCorrect = isAttempted && selectedOptionIndex === q.correctOptionIndex;

    return {
      questionId: qid,
      questionNumber: idx + 1,
      text: q.text,
      options: q.options,
      correctOptionIndex: q.correctOptionIndex,
      selectedOptionIndex,
      isViewed: viewedSet.has(qid),
      isAttempted,
      isCorrect,
      marks: q.marks,
      marksAwarded: isCorrect ? q.marks : 0,
      timeSpentMs: Number(timeSpentObj[qid] || 0)
    };
  });

  return {
    attemptId: attempt._id.toString(),
    exam: {
      id: attempt.examId._id.toString(),
      title: attempt.examId.title,
      description: attempt.examId.description,
      durationMinutes: attempt.examId.durationMinutes,
      passingPercentage: attempt.examId.passingPercentage
    },
    candidate: {
      id: attempt.candidateId._id.toString(),
      name: attempt.candidateId.name,
      email: attempt.candidateId.email
    },
    status: attempt.status,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    submittedAt: attempt.submittedAt,
    result: attempt.result,
    questionBreakdown
  };
}

async function listCandidateHistory(candidateId) {
  const attempts = await ExamAttempt.find({ candidateId })
    .sort({ createdAt: -1 })
    .populate('examId', 'title durationMinutes passingPercentage')
    .lean();

  const now = Date.now();
  return attempts.map((a) => ({
    attemptId: a._id.toString(),
    examId: a.examId ? a.examId._id.toString() : null,
    examTitle: a.examId ? a.examId.title : 'Deleted Exam',
    status: a.status,
    isExpired: a.status === 'IN_PROGRESS' && now >= new Date(a.expiresAt).getTime(),
    startedAt: a.startedAt,
    expiresAt: a.expiresAt,
    submittedAt: a.submittedAt,
    result: a.result
  }));
}

async function listAllResultsAdmin({ examId = null, status = null } = {}) {
  const filter = {};
  if (examId) {
    assertValidObjectId(examId, 'examId');
    filter.examId = examId;
  }
  if (status) {
    filter.status = status;
  }

  const attempts = await ExamAttempt.find(filter)
    .sort({ createdAt: -1 })
    .populate('candidateId', 'name email')
    .populate('examId', 'title durationMinutes passingPercentage')
    .lean();

  const now = Date.now();
  const output = [];
  for (const a of attempts) {
    // Auto-finalize any expired attempt when viewed in admin results
    if (a.status === 'IN_PROGRESS' && now >= new Date(a.expiresAt).getTime()) {
      const attemptDoc = await ExamAttempt.findById(a._id);
      const finalized = await finalizeAttempt(attemptDoc, {
        reason: 'DISCONNECT_EXPIRY',
        finalStatus: 'AUTO_SUBMITTED',
        submittedAt: attemptDoc.expiresAt
      });
      if (finalized) {
        a.status = finalized.updated.status;
        a.submittedAt = finalized.updated.submittedAt;
        a.result = finalized.updated.result;
      }
    }

    output.push({
      attemptId: a._id.toString(),
      candidate: a.candidateId
        ? { id: a.candidateId._id.toString(), name: a.candidateId.name, email: a.candidateId.email }
        : null,
      exam: a.examId
        ? {
            id: a.examId._id.toString(),
            title: a.examId.title,
            passingPercentage: a.examId.passingPercentage
          }
        : null,
      status: a.status,
      startedAt: a.startedAt,
      expiresAt: a.expiresAt,
      submittedAt: a.submittedAt,
      questionsViewedCount: (a.questionsViewed || []).length,
      totalQuestionsCount: (a.questionIds || []).length,
      result: a.result
    });
  }

  return output;
}

async function getAttemptActivityReportAdmin(attemptId) {
  assertValidObjectId(attemptId, 'attemptId');
  const attempt = await ExamAttempt.findById(attemptId)
    .populate('candidateId', 'name email')
    .populate('examId', 'title description durationMinutes passingPercentage')
    .lean();

  if (!attempt) {
    throw new AppError('Examination attempt not found', 404, 'ATTEMPT_NOT_FOUND');
  }

  const [questions, logs] = await Promise.all([
    loadOrderedQuestionsForAttempt(attempt),
    getAttemptActivities(attemptId)
  ]);

  const answerMap = new Map(
    (attempt.answers || []).map((a) => [a.questionId.toString(), a])
  );
  const viewedSet = new Set((attempt.questionsViewed || []).map((id) => id.toString()));
  const timeSpentObj = mapToPlainObject(attempt.questionTimeSpentMs);

  const questionActivitySummary = questions.map((q, idx) => {
    const qid = q._id.toString();
    const ans = answerMap.get(qid);
    const selectedOptionIndex = ans ? ans.selectedOptionIndex : null;
    const isAttempted = selectedOptionIndex !== null && selectedOptionIndex !== undefined;

    return {
      questionId: qid,
      questionNumber: idx + 1,
      text: q.text,
      options: q.options,
      correctOptionIndex: q.correctOptionIndex,
      selectedOptionIndex,
      isViewed: viewedSet.has(qid),
      isAttempted,
      isCorrect: isAttempted && selectedOptionIndex === q.correctOptionIndex,
      marks: q.marks,
      timeSpentMs: Number(timeSpentObj[qid] || 0),
      lastAnswerUpdatedAt: ans ? ans.updatedAt : null
    };
  });

  return {
    attemptId: attempt._id.toString(),
    candidate: attempt.candidateId
      ? { id: attempt.candidateId._id.toString(), name: attempt.candidateId.name, email: attempt.candidateId.email }
      : null,
    exam: attempt.examId
      ? {
          id: attempt.examId._id.toString(),
          title: attempt.examId.title,
          durationMinutes: attempt.examId.durationMinutes,
          passingPercentage: attempt.examId.passingPercentage
        }
      : null,
    status: attempt.status,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    submittedAt: attempt.submittedAt,
    result: attempt.result,
    questionActivitySummary,
    activityLogs: logs.map((l) => ({
      id: l._id.toString(),
      eventType: l.eventType,
      questionId: l.questionId ? l.questionId._id.toString() : null,
      questionText: l.questionId ? l.questionId.text : null,
      questionNumber: l.questionNumber,
      previousOptionIndex: l.previousOptionIndex,
      selectedOptionIndex: l.selectedOptionIndex,
      timeSpentMs: l.timeSpentMs,
      metadata: l.metadata || {},
      timestamp: l.timestamp
    }))
  };
}

async function getCandidateFullHistoryAdmin(candidateId) {
  assertValidObjectId(candidateId, 'candidateId');
  const [attempts, logs] = await Promise.all([
    ExamAttempt.find({ candidateId })
      .sort({ createdAt: -1 })
      .populate('examId', 'title durationMinutes passingPercentage')
      .lean(),
    getCandidateActivities(candidateId)
  ]);

  return {
    candidateId,
    attempts: attempts.map((a) => ({
      attemptId: a._id.toString(),
      examId: a.examId ? a.examId._id.toString() : null,
      examTitle: a.examId ? a.examId.title : 'Deleted Exam',
      status: a.status,
      startedAt: a.startedAt,
      expiresAt: a.expiresAt,
      submittedAt: a.submittedAt,
      result: a.result
    })),
    activityLogs: logs.map((l) => ({
      id: l._id.toString(),
      attemptId: l.attemptId.toString(),
      examTitle: l.examId ? l.examId.title : null,
      eventType: l.eventType,
      questionNumber: l.questionNumber,
      questionText: l.questionId ? l.questionId.text : null,
      previousOptionIndex: l.previousOptionIndex,
      selectedOptionIndex: l.selectedOptionIndex,
      timeSpentMs: l.timeSpentMs,
      metadata: l.metadata || {},
      timestamp: l.timestamp
    }))
  };
}

module.exports = {
  computeRemainingSeconds,
  sanitizeTimeDeltaMs,
  calculateResult,
  startOrResumeAttempt,
  getAttemptState,
  recordQuestionView,
  saveAnswer,
  flushActivityTime,
  submitAttempt,
  getAttemptResult,
  listCandidateHistory,
  listAllResultsAdmin,
  getAttemptActivityReportAdmin,
  getCandidateFullHistoryAdmin
};
