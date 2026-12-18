const mongoose = require('mongoose');

const ACTIVITY_EVENT_TYPES = [
  'EXAM_STARTED',
  'EXAM_RESUMED',
  'QUESTION_VIEWED',
  'ANSWER_SELECTED',
  'ANSWER_CHANGED',
  'TIME_SPENT_UPDATED',
  'EXAM_SUBMITTED',
  'EXAM_AUTO_SUBMITTED'
];

const activityLogSchema = new mongoose.Schema(
  {
    attemptId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ExamAttempt',
      required: true,
      index: true
    },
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
    eventType: {
      type: String,
      enum: ACTIVITY_EVENT_TYPES,
      required: true,
      index: true
    },
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      default: null
    },
    questionNumber: {
      type: Number,
      default: null
    },
    previousOptionIndex: {
      type: Number,
      default: null
    },
    selectedOptionIndex: {
      type: Number,
      default: null
    },
    timeSpentMs: {
      type: Number,
      default: null
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {}
    },
    timestamp: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    timestamps: false
  }
);

activityLogSchema.index({ attemptId: 1, timestamp: 1 });
activityLogSchema.index({ candidateId: 1, examId: 1, timestamp: 1 });

module.exports = {
  ActivityLog: mongoose.model('ActivityLog', activityLogSchema),
  ACTIVITY_EVENT_TYPES
};
