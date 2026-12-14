const express = require('express');
const router = express.Router();
const reviewController = require('../controllers/reviewController');
const { verifyToken } = require('../middleware/authMiddleware');
const { verifyAdmin } = require('../middleware/adminMiddleware');

router.get('/course/:courseId', reviewController.getReviewsByCourse);
router.post('/', verifyToken, reviewController.createReview);
router.get('/', verifyToken, verifyAdmin, reviewController.getAllReviews);
router.delete('/:id', verifyToken, verifyAdmin, reviewController.deleteReview);

module.exports = router;
