const express = require('express');
const adminController = require('../controllers/adminController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth, requireRole('admin'));

// Exam management
router.get('/exams', adminController.listExams);
router.post('/exams', adminController.createExam);
router.get('/exams/:examId', adminController.getExam);
router.put('/exams/:examId', adminController.updateExam);
router.delete('/exams/:examId', adminController.deleteExam);

// Question management
router.post('/exams/:examId/questions', adminController.addQuestion);
router.put('/questions/:questionId', adminController.updateQuestion);
router.delete('/questions/:questionId', adminController.deleteQuestion);

// Results & activity logs
router.get('/results', adminController.listResults);
router.get('/attempts/:attemptId/activity', adminController.getAttemptActivity);
router.get('/candidates/:candidateId/activity', adminController.getCandidateActivity);

module.exports = router;
