const express = require('express');
const router = express.Router();
const assignmentController = require('../controllers/assignmentController');
const { verifyToken } = require('../middleware/authMiddleware');
const { verifyAdmin } = require('../middleware/adminMiddleware');

router.get('/submissions', verifyToken, verifyAdmin, assignmentController.getAllSubmissions);
router.put('/submissions/:submissionId/grade', verifyToken, verifyAdmin, assignmentController.gradeSubmission);
router.get('/course/:courseId', verifyToken, assignmentController.getCourseAssignments);
router.post('/', verifyToken, verifyAdmin, assignmentController.createAssignment);
router.post('/:id/submit', verifyToken, assignmentController.submitAssignment);
router.delete('/:id', verifyToken, verifyAdmin, assignmentController.deleteAssignment);

module.exports = router;
