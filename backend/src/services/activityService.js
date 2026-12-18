const { ActivityLog } = require('../models/ActivityLog');

async function logActivity({
  attemptId,
  examId,
  candidateId,
  eventType,
  questionId = null,
  questionNumber = null,
  previousOptionIndex = null,
  selectedOptionIndex = null,
  timeSpentMs = null,
  metadata = {},
  timestamp = new Date()
}) {
  return ActivityLog.create({
    attemptId,
    examId,
    candidateId,
    eventType,
    questionId,
    questionNumber,
    previousOptionIndex,
    selectedOptionIndex,
    timeSpentMs,
    metadata,
    timestamp
  });
}

async function getAttemptActivities(attemptId) {
  return ActivityLog.find({ attemptId })
    .sort({ timestamp: 1, _id: 1 })
    .populate('questionId', 'text order options')
    .lean();
}

async function getCandidateActivities(candidateId, { examId = null } = {}) {
  const filter = { candidateId };
  if (examId) {
    filter.examId = examId;
  }

  return ActivityLog.find(filter)
    .sort({ timestamp: 1, _id: 1 })
    .populate('examId', 'title durationMinutes')
    .populate('questionId', 'text order')
    .lean();
}

module.exports = {
  logActivity,
  getAttemptActivities,
  getCandidateActivities
};
