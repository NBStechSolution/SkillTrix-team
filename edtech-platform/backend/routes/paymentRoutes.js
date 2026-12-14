const express = require('express');
const router = express.Router();
const paymentController = require('../controllers/paymentController');
const { verifyToken } = require('../middleware/authMiddleware');
const { verifyAdmin } = require('../middleware/adminMiddleware');

router.get('/config', paymentController.getPaymentConfig);
router.post('/webhook', paymentController.handleWebhook);
router.post('/create-order', verifyToken, paymentController.createOrder);
router.post('/verify', verifyToken, paymentController.verifyPayment);
router.get('/my', verifyToken, paymentController.getMyPayments);
router.get('/:paymentId/invoice', verifyToken, paymentController.getPaymentInvoice);
router.post('/:paymentId/refund', verifyToken, verifyAdmin, paymentController.refundPayment);
router.get('/', verifyToken, verifyAdmin, paymentController.getAllPayments);

module.exports = router;
