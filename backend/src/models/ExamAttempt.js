const mongoose = require('mongoose');

const answerItemSchema = new mongoose.Schema(
  {
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true
    },
    selectedOptionIndex: {
      type: Number,
      required: true,
      min: 0,
      max: 3
    },
    updatedAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
);

const resultSchema = new mongoose.Schema(
  {
    totalQuestions: { type: Number, required: true },
    totalAttempted: { type: Number, required: true },
    totalUnanswered: { type: Number, required: true },
    totalCorrect: { type: Number, required: true },
    totalIncorrect: { type: Number, required: true },
    totalMarks: { type: Number, required: true },
    marksObtained: { type: Number, required: true },
    percentage: { type: Number, required: true },
    status: { type: String, enum: ['PASS', 'FAIL'], required: true },
    calculatedAt: { type: Date, default: Date.now }
  },
  { _id: false }
);

const examAttemptSchema = new mongoose.Schema(
  {
    examId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Exam',
      required: true,
      index: true
    },
    candidateId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    questionIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Question'
      }
    ],
    startedAt: {
      type: Date,
      required: true
    },
    expiresAt: {
      type: Date,
      required: true
    },
    submittedAt: {
      type: Date,
      default: null
    },
    status: {
      type: String,
      enum: ['IN_PROGRESS', 'SUBMITTED', 'AUTO_SUBMITTED'],
      default: 'IN_PROGRESS',
      index: true
    },
    answers: {
      type: [answerItemSchema],
      default: []
    },
    questionsViewed: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Question'
      }
    ],
    questionTimeSpentMs: {
      type: Map,
      of: Number,
      default: {}
    },
    lastQuestionIndex: {
      type: Number,
      default: 0,
      min: 0
    },
    result: {
      type: resultSchema,
      default: null
    }
  },
  {
    timestamps: true
  }
);

// Prevent duplicate examination attempts/submissions per candidate per exam
examAttemptSchema.index({ examId: 1, candidateId: 1 }, { unique: true });

module.exports = mongoose.model('ExamAttempt', examAttemptSchema);
