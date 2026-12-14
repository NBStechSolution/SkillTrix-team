const courseModel = require('../../database/courses/courseModel');
const studentModel = require('../../database/students/studentProfile');
const paymentModel = require('../../database/payments/paymentModel');
const paymentService = require('../services/paymentService');
const { isReferralCodeValid } = require('./authController');
const { ensureStarterCatalog } = require('../config/seedData');
const { hasUsableCurriculum } = require('./courseController');

exports.getPaymentConfig = async (req, res) => {
    const mode = paymentService.getPaymentMode();
    const razorpayConfigured = paymentService.isRazorpayConfigured();
    const demoMode = paymentService.isDemoPaymentAllowed();

    return res.status(200).json({
        data: {
            mode,
            razorpayConfigured,
            keyId: razorpayConfigured ? process.env.RAZORPAY_KEY_ID : null,
            demoMode,
            available: razorpayConfigured || demoMode,
            message: (razorpayConfigured || demoMode)
                ? 'Payment gateway is ready.'
                : 'Online payments are currently unavailable. Please configure Razorpay or try again later.',
        },
    });
};

exports.createOrder = async (req, res) => {
    try {
        await ensureStarterCatalog();
        const { courseId, referralCode } = req.body;
        const uid = req.user.uid;

        if (!courseId) {
            return res.status(400).json({ error: 'courseId is required.' });
        }

        const course = await courseModel.getCourseById(courseId);
        if (!course) {
            return res.status(404).json({ error: 'Course not found.' });
        }
        if (!courseModel.isPublishedStatus(course.status) || !hasUsableCurriculum(course)) {
            return res.status(400).json({
                error: 'Curriculum Unavailable',
                message: 'Curriculum Pending: this course does not yet have usable lessons open for paid purchase.',
            });
        }

        const student = await studentModel.getStudentProfile(uid);
        if (student && Array.isArray(student.enrolledCourses) && student.enrolledCourses.includes(courseId)) {
            return res.status(400).json({ error: 'You are already enrolled in this course.' });
        }

        let appliedReferral = null;
        if (referralCode) {
            const refCheck = await isReferralCodeValid(referralCode, uid);
            if (!refCheck.valid) {
                return res.status(400).json({ error: refCheck.reason || 'Invalid referral code.' });
            }
            appliedReferral = refCheck.code;
        }

        const pricing = paymentService.computeOrderTotals(course.price, Boolean(appliedReferral));
        const receiptId = `rcpt_${uid.substring(0, 6)}_${courseId.substring(0, 12)}_${Date.now().toString().slice(-6)}`;

        const order = await paymentService.createOrder(pricing.total, receiptId);

        await paymentModel.createPaymentOrder(order.id, {
            uid,
            courseId,
            courseTitle: course.title,
            referralCode: appliedReferral,
            ...pricing,
            demoMode: Boolean(order.demoMode),
            demoSecret: order.demoSecret || null,
            status: 'created',
        });

        const responsePayload = {
            id: order.id,
            amount: order.amount,
            currency: order.currency,
            receipt: order.receipt,
            courseTitle: course.title,
            pricing,
            demoMode: Boolean(order.demoMode),
        };

        if (order.demoMode && order.demoSecret) {
            const demoPaymentId = `pay_demo_${Date.now()}`;
            responsePayload.demoPaymentId = demoPaymentId;
            responsePayload.demoSignature = paymentService.generateDemoSignature(order.id, demoPaymentId, order.demoSecret);
        }

        return res.status(200).json({ data: responsePayload });
    } catch (error) {
        console.error('Order Creation Error:', error);
        const status = error.status || (error.message.includes('not configured') ? 503 : 500);
        return res.status(status).json({ error: error.message || 'Failed to create payment order' });
    }
};

async function settlePaidOrder(orderRecord, paymentId, studentUser = {}, extras = {}) {
    await paymentModel.updatePaymentOrder(orderRecord.orderId, {
        status: 'paid',
        paymentId,
        ...extras,
    });

    await studentModel.enrollStudentInCourse(orderRecord.uid, orderRecord.courseId);
    await courseModel.incrementCourseEnrollment(orderRecord.courseId);

    const student = await studentModel.getStudentProfile(orderRecord.uid);
    return paymentModel.recordPayment({
        uid: orderRecord.uid,
        studentName: student?.displayName || studentUser.name || 'Student',
        studentEmail: student?.email || studentUser.email || '',
        courseId: orderRecord.courseId,
        courseTitle: orderRecord.courseTitle,
        orderId: orderRecord.orderId,
        paymentId,
        amount: orderRecord.total,
        basePrice: orderRecord.basePrice,
        tax: orderRecord.tax,
        discount: orderRecord.discount,
        referralCode: orderRecord.referralCode || null,
        currency: orderRecord.currency || 'INR',
        status: 'success',
        ...extras,
    });
}

exports.verifyPayment = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        const uid = req.user.uid;

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            return res.status(400).json({ error: 'Missing payment verification parameters.' });
        }

        const orderRecord = await paymentModel.getPaymentOrder(razorpay_order_id);
        if (!orderRecord) {
            return res.status(404).json({ error: 'Payment order not found.' });
        }
        if (orderRecord.uid !== uid) {
            return res.status(403).json({ error: 'Payment order does not belong to the authenticated user.' });
        }
        if (orderRecord.status === 'paid') {
            return res.status(409).json({
                error: 'Duplicate Payment',
                message: 'This payment order has already been verified and processed.',
                alreadyProcessed: true,
                courseId: orderRecord.courseId,
            });
        }

        const isValid = paymentService.verifyPaymentSignature(
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature,
            orderRecord.demoSecret
        );

        if (!isValid) {
            return res.status(400).json({ error: 'Invalid Payment Signature' });
        }

        await settlePaidOrder(orderRecord, razorpay_payment_id, req.user);

        return res.status(200).json({
            message: 'Payment verified and course unlocked',
            courseId: orderRecord.courseId,
        });
    } catch (error) {
        console.error('Payment Verification Error:', error);
        const isProd = (process.env.NODE_ENV || 'development').toLowerCase() === 'production';
        return res.status(500).json({ error: 'Failed to verify payment', ...(isProd ? {} : { details: error.message }) });
    }
};

exports.handleWebhook = async (req, res) => {
    try {
        const signature = req.headers['x-razorpay-signature'];
        const rawPayload = req.rawBody ? req.rawBody : JSON.stringify(req.body || {});
        const validSig = paymentService.verifyWebhookSignature(rawPayload, signature);
        if (!validSig) {
            return res.status(400).json({ error: 'Invalid webhook signature.' });
        }

        const eventName = req.body?.event;
        const payEntity = req.body?.payload?.payment?.entity || {};
        const refundEntity = req.body?.payload?.refund?.entity || {};

        if (eventName === 'payment.captured' && payEntity.order_id && payEntity.id) {
            const orderRecord = await paymentModel.getPaymentOrder(payEntity.order_id);
            if (!orderRecord) {
                return res.status(200).json({ received: true, ignored: 'Order not found' });
            }
            if (orderRecord.status === 'paid') {
                return res.status(200).json({ received: true, alreadyProcessed: true });
            }
            await settlePaidOrder(orderRecord, payEntity.id, {}, { webhookCaptured: true });
            return res.status(200).json({ received: true, processed: 'payment.captured' });
        }

        if (eventName === 'payment.failed' && payEntity.order_id) {
            const orderRecord = await paymentModel.getPaymentOrder(payEntity.order_id);
            if (orderRecord && orderRecord.status !== 'paid') {
                await paymentModel.updatePaymentOrder(payEntity.order_id, {
                    status: 'failed',
                    failureReason: payEntity.error_description || 'Payment failed',
                });
            }
            return res.status(200).json({ received: true, processed: 'payment.failed' });
        }

        if (eventName === 'refund.processed' && refundEntity.payment_id) {
            const payRecord = await paymentModel.getPaymentRecordById(refundEntity.payment_id);
            if (payRecord) {
                await paymentModel.updatePaymentRecord(payRecord.id, {
                    status: 'refunded',
                    refundId: refundEntity.id || null,
                    refundedAt: new Date().toISOString(),
                });
            }
            return res.status(200).json({ received: true, processed: 'refund.processed' });
        }

        return res.status(200).json({ received: true, ignored: eventName || 'unknown' });
    } catch (error) {
        const status = error.status || 500;
        const isProd = (process.env.NODE_ENV || 'development').toLowerCase() === 'production';
        return res.status(status).json({ error: error.message || 'Webhook processing error', ...(isProd ? {} : { details: error.message }) });
    }
};

exports.getPaymentInvoice = async (req, res) => {
    try {
        const record = await paymentModel.getPaymentRecordById(req.params.paymentId);
        if (!record) {
            return res.status(404).json({ error: 'Payment record not found.' });
        }
        const profile = await studentModel.getStudentProfile(req.user.uid);
        const isAdmin = profile && (profile.role === 'admin' || profile.role === 'superadmin');
        if (record.uid !== req.user.uid && !isAdmin) {
            return res.status(403).json({ error: 'Access denied to this invoice.' });
        }

        const issueIso = record.timestamp?._seconds
            ? new Date(record.timestamp._seconds * 1000).toISOString()
            : (record.timestamp || new Date().toISOString());

        const invoiceNumber = `INV-${String(record.paymentId || record.id).slice(-8).toUpperCase()}`;
        return res.status(200).json({
            data: {
                invoiceNumber,
                issueDate: issueIso,
                sellerName: 'SkillTrix EdTech Platform',
                sellerNote: 'SAC 999293 · Commercial Training & Online Coaching',
                studentName: record.studentName || profile?.displayName || 'Student',
                studentEmail: record.studentEmail || profile?.email || '',
                courseId: record.courseId,
                courseTitle: record.courseTitle || record.courseId,
                orderId: record.orderId,
                paymentId: record.paymentId || record.id,
                basePrice: Number(record.basePrice ?? record.amount ?? 0),
                tax: Number(record.tax ?? 0),
                gstRatePercent: 18,
                discount: Number(record.discount ?? 0),
                total: Number(record.amount ?? 0),
                currency: record.currency || 'INR',
                referralCode: record.referralCode || null,
                status: record.status || 'success',
                refundId: record.refundId || null,
            },
        });
    } catch (error) {
        console.error('getPaymentInvoice error:', error);
        return res.status(500).json({ error: 'Failed to generate invoice details' });
    }
};

exports.refundPayment = async (req, res) => {
    try {
        const record = await paymentModel.getPaymentRecordById(req.params.paymentId);
        if (!record) {
            return res.status(404).json({ error: 'Payment record not found.' });
        }
        if (record.status === 'refunded') {
            return res.status(409).json({ error: 'Payment has already been refunded.' });
        }

        const refundRes = await paymentService.createRazorpayRefund(record.paymentId || record.id);
        const updated = await paymentModel.updatePaymentRecord(record.id, {
            status: 'refunded',
            refundId: refundRes?.id || null,
            refundReason: String(req.body?.reason || 'Admin initiated refund').trim(),
            refundedBy: req.user.uid,
            refundedAt: new Date().toISOString(),
        });

        return res.status(200).json({ message: 'Payment marked refunded', data: updated });
    } catch (error) {
        console.error('refundPayment error:', error);
        return res.status(500).json({ error: 'Failed to process refund' });
    }
};

exports.getMyPayments = async (req, res) => {
    try {
        const payments = await paymentModel.getPaymentsByStudent(req.user.uid);
        return res.status(200).json({ data: payments });
    } catch (error) {
        console.error('getMyPayments error:', error);
        return res.status(500).json({ error: 'Failed to load payment history' });
    }
};

exports.getAllPayments = async (req, res) => {
    try {
        const payments = await paymentModel.getAllPayments();
        return res.status(200).json({ data: payments });
    } catch (error) {
        console.error('getAllPayments error:', error);
        return res.status(500).json({ error: 'Failed to load payments' });
    }
};
