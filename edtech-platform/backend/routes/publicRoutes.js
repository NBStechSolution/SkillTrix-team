const express = require('express');
const router = express.Router();
const publicController = require('../controllers/publicController');
const quizController = require('../controllers/quizController');
const { verifyToken } = require('../middleware/authMiddleware');

router.get('/leaderboard', quizController.getLeaderboard);
router.get('/public/stats', publicController.getPlatformStats);
router.post('/contact', publicController.submitContact);
router.post('/newsletter', publicController.subscribeNewsletter);
router.post('/ai/chat', verifyToken, publicController.askAiTutor);

module.exports = router;
