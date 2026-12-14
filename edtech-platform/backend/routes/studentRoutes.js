const express = require('express');
const router = express.Router();
const studentController = require('../controllers/studentController');
const { verifyToken } = require('../middleware/authMiddleware');
const { verifyAdmin } = require('../middleware/adminMiddleware');

router.get('/dashboard', verifyToken, studentController.getStudentDashboard);
router.get('/contacts', verifyToken, studentController.getMessagingContacts);
router.get('/', verifyToken, verifyAdmin, studentController.getAllStudentsAdmin);

module.exports = router;
