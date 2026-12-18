const express = require('express');
const attemptController = require('../controllers/attemptController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);

router.get('/my/history', requireRole('candidate'), attemptController.myHistory);
router.post('/start/:examId', requireRole('candidate'), attemptController.startOrResume);
router.get('/:attemptId', requireRole('candidate'), attemptController.getState);
router.post('/:attemptId/view', requireRole('candidate'), attemptController.viewQuestion);
router.put('/:attemptId/answer', requireRole('candidate'), attemptController.saveAnswer);
router.post('/:attemptId/activity', requireRole('candidate'), attemptController.flushActivity);
router.post('/:attemptId/submit', requireRole('candidate'), attemptController.submit);
router.get('/:attemptId/result', attemptController.getResult);

module.exports = router;
