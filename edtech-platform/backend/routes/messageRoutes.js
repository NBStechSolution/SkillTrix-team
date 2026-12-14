const express = require('express');
const router = express.Router();
const messageController = require('../controllers/messageController');
const { verifyToken } = require('../middleware/authMiddleware');

router.get('/:peerId', verifyToken, messageController.getConversationHistory);
router.post('/:peerId', verifyToken, messageController.sendMessageRest);

module.exports = router;
