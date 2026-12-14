const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { verifyToken } = require('../middleware/authMiddleware');
const { verifyAdmin } = require('../middleware/adminMiddleware');

router.get('/stats', verifyToken, verifyAdmin, adminController.getAdminStats);
router.post('/announcements', verifyToken, verifyAdmin, adminController.createAnnouncement);
router.get('/contacts', verifyToken, verifyAdmin, adminController.getSupportContacts);
router.patch('/contacts/:id', verifyToken, verifyAdmin, adminController.updateContactStatus);
router.get('/newsletter', verifyToken, verifyAdmin, adminController.getNewsletterSubscribers);

module.exports = router;
