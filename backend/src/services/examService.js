const Exam = require('../models/Exam');
const Question = require('../models/Question');
const ExamAttempt = require('../models/ExamAttempt');
const { ActivityLog } = require('../models/ActivityLog');
const { EXAM_DURATION_MINUTES } = require('../config/env');
const { AppError } = require('../middleware/errorHandler');
const { assertValidObjectId } = require('../middleware/validate');

function validateExamPayload(payload) {
  const { title, description, durationMinutes, passingPercentage, isPublished } = payload;

  if (!title || typeof title !== 'string' || title.trim().length < 3) {
    throw new AppError('Exam title must be at least 3 characters', 400, 'VALIDATION_ERROR');
  }

  if (durationMinutes !== undefined && Number(durationMinutes) !== EXAM_DURATION_MINUTES) {
    throw new AppError(
      `Business rule violation: Examination duration must be exactly ${EXAM_DURATION_MINUTES} minutes`,
      400,
      'INVALID_DURATION'
    );
  }

  const passPct = passingPercentage !== undefined ? Number(passingPercentage) : 40;
  if (Number.isNaN(passPct) || passPct < 1 || passPct > 100) {
    throw new AppError('Passing percentage must be between 1 and 100', 400, 'VALIDATION_ERROR');
  }

  return {
    title: title.trim(),
    description: typeof description === 'string' ? description.trim() : '',
    durationMinutes: EXAM_DURATION_MINUTES,
    passingPercentage: passPct,
    isPublished: Boolean(isPublished)
  };
}

function validateQuestionPayload(payload) {
  const { text, options, correctOptionIndex, marks, order } = payload;

  if (!text || typeof text !== 'string' || text.trim().length < 5) {
    throw new AppError('Question text must be at least 5 characters', 400, 'VALIDATION_ERROR');
  }

  if (!Array.isArray(options) || options.length !== 4) {
    throw new AppError('Each question must have exactly 4 options', 400, 'VALIDATION_ERROR');
  }

  const cleanOptions = options.map((opt) => (typeof opt === 'string' ? opt.trim() : ''));
  if (cleanOptions.some((opt) => opt.length === 0)) {
    throw new AppError('All 4 options must be non-empty', 400, 'VALIDATION_ERROR');
  }

  const correctIdx = Number(correctOptionIndex);
  if (!Number.isInteger(correctIdx) || correctIdx < 0 || correctIdx > 3) {
    throw new AppError('correctOptionIndex must be an integer between 0 and 3', 400, 'VALIDATION_ERROR');
  }

  const numericMarks = Number(marks);
  if (Number.isNaN(numericMarks) || numericMarks < 1 || numericMarks > 100) {
    throw new AppError('Marks must be a number between 1 and 100', 400, 'VALIDATION_ERROR');
  }

  const result = {
    text: text.trim(),
    options: cleanOptions,
    correctOptionIndex: correctIdx,
    marks: numericMarks
  };

  if (order !== undefined) {
    const numericOrder = Number(order);
    if (!Number.isInteger(numericOrder) || numericOrder < 1) {
      throw new AppError('Question order must be a positive integer', 400, 'VALIDATION_ERROR');
    }
    result.order = numericOrder;
  }

  return result;
}

async function listPublishedExamsForCandidate(candidateId) {
  const exams = await Exam.find({ isPublished: true }).sort({ createdAt: -1 }).lean();
  const examIds = exams.map((e) => e._id);

  const [questionStats, attempts] = await Promise.all([
    Question.aggregate([
      { $match: { examId: { $in: examIds } } },
      {
        $group: {
          _id: '$examId',
          questionCount: { $sum: 1 },
          totalMarks: { $sum: '$marks' }
        }
      }
    ]),
    ExamAttempt.find({ candidateId, examId: { $in: examIds } }).lean()
  ]);

  const statsMap = new Map(questionStats.map((s) => [s._id.toString(), s]));
  const attemptMap = new Map(attempts.map((a) => [a.examId.toString(), a]));

  const now = Date.now();
  return exams
    .map((exam) => {
      const stats = statsMap.get(exam._id.toString()) || { questionCount: 0, totalMarks: 0 };
      const attempt = attemptMap.get(exam._id.toString()) || null;
      let attemptSummary = null;
      if (attempt) {
        const isExpired = attempt.status === 'IN_PROGRESS' && now >= new Date(attempt.expiresAt).getTime();
        attemptSummary = {
          attemptId: attempt._id.toString(),
          status: attempt.status,
          isExpired,
          startedAt: attempt.startedAt,
          expiresAt: attempt.expiresAt,
          submittedAt: attempt.submittedAt,
          result: attempt.result || null
        };
      }
      return {
        id: exam._id.toString(),
        title: exam.title,
        description: exam.description,
        durationMinutes: exam.durationMinutes,
        passingPercentage: exam.passingPercentage,
        questionCount: stats.questionCount,
        totalMarks: stats.totalMarks,
        attempt: attemptSummary
      };
    })
    .filter((exam) => exam.questionCount > 0);
}

async function listAllExamsAdmin() {
  const exams = await Exam.find()
    .sort({ createdAt: -1 })
    .populate('createdBy', 'name email')
    .lean();

  const examIds = exams.map((e) => e._id);
  const [questionStats, attemptStats] = await Promise.all([
    Question.aggregate([
      { $match: { examId: { $in: examIds } } },
      {
        $group: {
          _id: '$examId',
          questionCount: { $sum: 1 },
          totalMarks: { $sum: '$marks' }
        }
      }
    ]),
    ExamAttempt.aggregate([
      { $match: { examId: { $in: examIds } } },
      {
        $group: {
          _id: '$examId',
          attemptCount: { $sum: 1 },
          submittedCount: {
            $sum: {
              $cond: [{ $in: ['$status', ['SUBMITTED', 'AUTO_SUBMITTED']] }, 1, 0]
            }
          }
        }
      }
    ])
  ]);

  const qMap = new Map(questionStats.map((s) => [s._id.toString(), s]));
  const aMap = new Map(attemptStats.map((s) => [s._id.toString(), s]));

  return exams.map((exam) => {
    const q = qMap.get(exam._id.toString()) || { questionCount: 0, totalMarks: 0 };
    const a = aMap.get(exam._id.toString()) || { attemptCount: 0, submittedCount: 0 };
    return {
      id: exam._id.toString(),
      title: exam.title,
      description: exam.description,
      durationMinutes: exam.durationMinutes,
      passingPercentage: exam.passingPercentage,
      isPublished: exam.isPublished,
      questionCount: q.questionCount,
      totalMarks: q.totalMarks,
      attemptCount: a.attemptCount,
      submittedCount: a.submittedCount,
      createdBy: exam.createdBy,
      createdAt: exam.createdAt,
      updatedAt: exam.updatedAt
    };
  });
}

async function getExamWithQuestionsAdmin(examId) {
  assertValidObjectId(examId, 'examId');
  const exam = await Exam.findById(examId).lean();
  if (!exam) {
    throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
  }

  const questions = await Question.find({ examId }).sort({ order: 1, createdAt: 1 }).lean();
  return {
    exam: {
      id: exam._id.toString(),
      title: exam.title,
      description: exam.description,
      durationMinutes: exam.durationMinutes,
      passingPercentage: exam.passingPercentage,
      isPublished: exam.isPublished,
      createdAt: exam.createdAt,
      updatedAt: exam.updatedAt
    },
    questions: questions.map((q) => ({
      id: q._id.toString(),
      examId: q.examId.toString(),
      order: q.order,
      text: q.text,
      options: q.options,
      correctOptionIndex: q.correctOptionIndex,
      marks: q.marks,
      createdAt: q.createdAt,
      updatedAt: q.updatedAt
    }))
  };
}

async function createExamAdmin(payload, adminUserId) {
  const valid = validateExamPayload(payload);
  const exam = await Exam.create({
    ...valid,
    createdBy: adminUserId
  });
  return {
    id: exam._id.toString(),
    title: exam.title,
    description: exam.description,
    durationMinutes: exam.durationMinutes,
    passingPercentage: exam.passingPercentage,
    isPublished: exam.isPublished,
    createdAt: exam.createdAt
  };
}

async function updateExamAdmin(examId, payload) {
  assertValidObjectId(examId, 'examId');
  const exam = await Exam.findById(examId);
  if (!exam) {
    throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
  }

  if (payload.durationMinutes !== undefined && Number(payload.durationMinutes) !== EXAM_DURATION_MINUTES) {
    throw new AppError(
      `Business rule violation: Examination duration must be exactly ${EXAM_DURATION_MINUTES} minutes`,
      400,
      'INVALID_DURATION'
    );
  }

  if (payload.title !== undefined) {
    if (typeof payload.title !== 'string' || payload.title.trim().length < 3) {
      throw new AppError('Exam title must be at least 3 characters', 400, 'VALIDATION_ERROR');
    }
    exam.title = payload.title.trim();
  }

  if (payload.description !== undefined) {
    exam.description = typeof payload.description === 'string' ? payload.description.trim() : '';
  }

  if (payload.passingPercentage !== undefined) {
    const pct = Number(payload.passingPercentage);
    if (Number.isNaN(pct) || pct < 1 || pct > 100) {
      throw new AppError('Passing percentage must be between 1 and 100', 400, 'VALIDATION_ERROR');
    }
    exam.passingPercentage = pct;
  }

  if (payload.isPublished !== undefined) {
    if (Boolean(payload.isPublished)) {
      const qCount = await Question.countDocuments({ examId });
      if (qCount === 0) {
        throw new AppError('Cannot publish an examination with zero questions', 400, 'NO_QUESTIONS');
      }
    }
    exam.isPublished = Boolean(payload.isPublished);
  }

  await exam.save();
  return {
    id: exam._id.toString(),
    title: exam.title,
    description: exam.description,
    durationMinutes: exam.durationMinutes,
    passingPercentage: exam.passingPercentage,
    isPublished: exam.isPublished,
    updatedAt: exam.updatedAt
  };
}

async function deleteExamAdmin(examId) {
  assertValidObjectId(examId, 'examId');
  const exam = await Exam.findById(examId);
  if (!exam) {
    throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
  }

  await Promise.all([
    Question.deleteMany({ examId }),
    ExamAttempt.deleteMany({ examId }),
    ActivityLog.deleteMany({ examId }),
    Exam.deleteOne({ _id: examId })
  ]);

  return { deleted: true, examId };
}

async function addQuestionAdmin(examId, payload) {
  assertValidObjectId(examId, 'examId');
  const exam = await Exam.findById(examId);
  if (!exam) {
    throw new AppError('Examination not found', 404, 'EXAM_NOT_FOUND');
  }

  const valid = validateQuestionPayload(payload);
  if (valid.order === undefined) {
    const count = await Question.countDocuments({ examId });
    valid.order = count + 1;
  }

  const question = await Question.create({
    examId,
    ...valid
  });

  return {
    id: question._id.toString(),
    examId: question.examId.toString(),
    order: question.order,
    text: question.text,
    options: question.options,
    correctOptionIndex: question.correctOptionIndex,
    marks: question.marks
  };
}

async function updateQuestionAdmin(questionId, payload) {
  assertValidObjectId(questionId, 'questionId');
  const question = await Question.findById(questionId);
  if (!question) {
    throw new AppError('Question not found', 404, 'QUESTION_NOT_FOUND');
  }

  const merged = {
    text: payload.text !== undefined ? payload.text : question.text,
    options: payload.options !== undefined ? payload.options : question.options,
    correctOptionIndex:
      payload.correctOptionIndex !== undefined ? payload.correctOptionIndex : question.correctOptionIndex,
    marks: payload.marks !== undefined ? payload.marks : question.marks,
    order: payload.order !== undefined ? payload.order : question.order
  };

  const valid = validateQuestionPayload(merged);
  question.text = valid.text;
  question.options = valid.options;
  question.correctOptionIndex = valid.correctOptionIndex;
  question.marks = valid.marks;
  question.order = valid.order;

  await question.save();
  return {
    id: question._id.toString(),
    examId: question.examId.toString(),
    order: question.order,
    text: question.text,
    options: question.options,
    correctOptionIndex: question.correctOptionIndex,
    marks: question.marks
  };
}

async function deleteQuestionAdmin(questionId) {
  assertValidObjectId(questionId, 'questionId');
  const question = await Question.findById(questionId);
  if (!question) {
    throw new AppError('Question not found', 404, 'QUESTION_NOT_FOUND');
  }

  await Question.deleteOne({ _id: questionId });
  return { deleted: true, questionId };
}

module.exports = {
  validateExamPayload,
  validateQuestionPayload,
  listPublishedExamsForCandidate,
  listAllExamsAdmin,
  getExamWithQuestionsAdmin,
  createExamAdmin,
  updateExamAdmin,
  deleteExamAdmin,
  addQuestionAdmin,
  updateQuestionAdmin,
  deleteQuestionAdmin
};
