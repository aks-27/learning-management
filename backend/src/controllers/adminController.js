const examService = require('../services/examService');
const attemptService = require('../services/attemptService');
const { asyncHandler } = require('../middleware/validate');

const listExams = asyncHandler(async (_req, res) => {
  const exams = await examService.listAllExamsAdmin();
  res.status(200).json({ success: true, data: { exams } });
});

const getExam = asyncHandler(async (req, res) => {
  const data = await examService.getExamWithQuestionsAdmin(req.params.examId);
  res.status(200).json({ success: true, data });
});

const createExam = asyncHandler(async (req, res) => {
  const exam = await examService.createExamAdmin(req.body, req.user._id);
  res.status(201).json({ success: true, data: { exam } });
});

const updateExam = asyncHandler(async (req, res) => {
  const exam = await examService.updateExamAdmin(req.params.examId, req.body);
  res.status(200).json({ success: true, data: { exam } });
});

const deleteExam = asyncHandler(async (req, res) => {
  const data = await examService.deleteExamAdmin(req.params.examId);
  res.status(200).json({ success: true, data });
});

const addQuestion = asyncHandler(async (req, res) => {
  const question = await examService.addQuestionAdmin(req.params.examId, req.body);
  res.status(201).json({ success: true, data: { question } });
});

const updateQuestion = asyncHandler(async (req, res) => {
  const question = await examService.updateQuestionAdmin(req.params.questionId, req.body);
  res.status(200).json({ success: true, data: { question } });
});

const deleteQuestion = asyncHandler(async (req, res) => {
  const data = await examService.deleteQuestionAdmin(req.params.questionId);
  res.status(200).json({ success: true, data });
});

const listResults = asyncHandler(async (req, res) => {
  const results = await attemptService.listAllResultsAdmin({
    examId: req.query.examId || null,
    status: req.query.status || null
  });
  res.status(200).json({ success: true, data: { results } });
});

const getAttemptActivity = asyncHandler(async (req, res) => {
  const report = await attemptService.getAttemptActivityReportAdmin(req.params.attemptId);
  res.status(200).json({ success: true, data: report });
});

const getCandidateActivity = asyncHandler(async (req, res) => {
  const report = await attemptService.getCandidateFullHistoryAdmin(req.params.candidateId);
  res.status(200).json({ success: true, data: report });
});

module.exports = {
  listExams,
  getExam,
  createExam,
  updateExam,
  deleteExam,
  addQuestion,
  updateQuestion,
  deleteQuestion,
  listResults,
  getAttemptActivity,
  getCandidateActivity
};
