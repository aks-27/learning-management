const examService = require('../services/examService');
const { asyncHandler } = require('../middleware/validate');

const listPublishedExams = asyncHandler(async (req, res) => {
  const exams = await examService.listPublishedExamsForCandidate(req.user._id);
  res.status(200).json({
    success: true,
    data: { exams }
  });
});

module.exports = {
  listPublishedExams
};
