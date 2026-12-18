const attemptService = require('../services/attemptService');
const { asyncHandler } = require('../middleware/validate');

const startOrResume = asyncHandler(async (req, res) => {
  const clientInfo = {
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'] || null
  };
  const data = await attemptService.startOrResumeAttempt(req.params.examId, req.user._id, clientInfo);
  res.status(data.resumed ? 200 : 201).json({
    success: true,
    data
  });
});

const getState = asyncHandler(async (req, res) => {
  const data = await attemptService.getAttemptState(req.params.attemptId, req.user._id);
  res.status(200).json({
    success: true,
    data
  });
});

const viewQuestion = asyncHandler(async (req, res) => {
  const data = await attemptService.recordQuestionView(req.params.attemptId, req.user._id, req.body);
  res.status(200).json({
    success: true,
    data
  });
});

const saveAnswer = asyncHandler(async (req, res) => {
  const data = await attemptService.saveAnswer(req.params.attemptId, req.user._id, req.body);
  res.status(200).json({
    success: true,
    data
  });
});

const flushActivity = asyncHandler(async (req, res) => {
  const data = await attemptService.flushActivityTime(req.params.attemptId, req.user._id, req.body);
  res.status(200).json({
    success: true,
    data
  });
});

const submit = asyncHandler(async (req, res) => {
  const data = await attemptService.submitAttempt(req.params.attemptId, req.user._id, req.body);
  res.status(200).json({
    success: true,
    data
  });
});

const getResult = asyncHandler(async (req, res) => {
  const data = await attemptService.getAttemptResult(req.params.attemptId, req.user);
  res.status(200).json({
    success: true,
    data
  });
});

const myHistory = asyncHandler(async (req, res) => {
  const history = await attemptService.listCandidateHistory(req.user._id);
  res.status(200).json({
    success: true,
    data: { history }
  });
});

module.exports = {
  startOrResume,
  getState,
  viewQuestion,
  saveAnswer,
  flushActivity,
  submit,
  getResult,
  myHistory
};
