const express = require('express');
const router = express.Router();
const certificateController = require('../controllers/certificateController');
const { verifyToken } = require('../middleware/authMiddleware');
const { verifyAdmin } = require('../middleware/adminMiddleware');

router.get('/my', verifyToken, certificateController.getMyCertificates);
router.get('/', verifyToken, verifyAdmin, certificateController.getAllCertificates);
router.post('/request', verifyToken, certificateController.requestCertificate);
router.post('/:certificateId/unlock', verifyToken, verifyAdmin, certificateController.unlockCertificate);
router.get('/:certificateId/download', verifyToken, certificateController.downloadCertificate);
router.get('/verify/:certificateId', certificateController.verifyCertificate);

module.exports = router;
