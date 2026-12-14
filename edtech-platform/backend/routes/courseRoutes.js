const express = require('express');
const router = express.Router();
const courseController = require('../controllers/courseController');
const { verifyToken, optionalVerifyToken } = require('../middleware/authMiddleware');
const { verifyAdmin } = require('../middleware/adminMiddleware');

// Public/optional-auth catalog routes (draft visibility enforced in controller)
router.get('/', optionalVerifyToken, courseController.getAllCourses);
router.get('/:id', optionalVerifyToken, courseController.getCourseById);

// Protected student learning routes
router.post('/:id/enroll', verifyToken, courseController.enrollCourse);
router.get('/:id/progress', verifyToken, courseController.getCourseProgress);
router.put('/:id/progress', verifyToken, courseController.updateCourseProgress);
router.get('/:id/notes', verifyToken, courseController.getCourseNotes);
router.put('/:id/notes', verifyToken, courseController.saveCourseNotes);

// Admin course management routes
router.post('/', verifyToken, verifyAdmin, courseController.createCourse);
router.put('/:id', verifyToken, verifyAdmin, courseController.updateCourse);
router.delete('/:id', verifyToken, verifyAdmin, courseController.deleteCourse);

module.exports = router;
