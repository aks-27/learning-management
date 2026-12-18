const express = require('express');
const examController = require('../controllers/examController');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.use(requireAuth);
router.get('/', examController.listPublishedExams);

module.exports = router;
