const express = require('express');
const router = express.Router();
const quizController = require('../controllers/quizController');
const { verifyToken } = require('../middleware/authMiddleware');
const { verifyAdmin } = require('../middleware/adminMiddleware');

router.get('/:courseId/questions', verifyToken, quizController.getQuizQuestions);
router.get('/:courseId/admin', verifyToken, verifyAdmin, quizController.getQuizForAdmin);
router.put('/:courseId', verifyToken, verifyAdmin, quizController.upsertQuiz);
router.post('/submit', verifyToken, quizController.submitQuiz);
router.get('/:courseId', verifyToken, quizController.getQuizResult);

module.exports = router;
