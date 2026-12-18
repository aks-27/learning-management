const express = require('express');
const authRoutes = require('./authRoutes');
const examRoutes = require('./examRoutes');
const attemptRoutes = require('./attemptRoutes');
const adminRoutes = require('./adminRoutes');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    status: 'OK',
    serverTime: new Date().toISOString()
  });
});

router.use('/auth', authRoutes);
router.use('/exams', examRoutes);
router.use('/attempts', attemptRoutes);
router.use('/admin', adminRoutes);

module.exports = router;
