const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { verifyToken } = require('../middleware/authMiddleware');

router.post('/register', verifyToken, authController.registerUser);
router.get('/profile', verifyToken, authController.getUserProfile);
router.put('/profile', verifyToken, authController.updateUserProfile);
router.delete('/account', verifyToken, authController.deleteMyAccount);
router.get('/referral/:code', verifyToken, authController.validateReferral);

module.exports = router;
