const Razorpay = require('razorpay');
const crypto = require('crypto');

const GST_RATE = 0.18;
const REFERRAL_DISCOUNT_INR = 100;

let razorpayInstance = null;
let razorpayKeyCache = null;

function isPlaceholder(val) {
    if (!val) return true;
    const lower = String(val).trim().toLowerCase();
    return !lower || lower.includes('your_') || lower.includes('xxxx') || lower.includes('placeholder');
}

function isProductionEnv() {
    return String(process.env.NODE_ENV || 'development').toLowerCase() === 'production';
}

function isRazorpayConfigured() {
    return (
        !isPlaceholder(process.env.RAZORPAY_KEY_ID) &&
        !isPlaceholder(process.env.RAZORPAY_KEY_SECRET)
    );
}

/**
 * Demo payments are strictly prohibited in production environments.
 */
function isDemoPaymentAllowed() {
    if (isProductionEnv()) return false;
    return process.env.ALLOW_DEMO_PAYMENTS === 'true' && !isRazorpayConfigured();
}

function getPaymentMode() {
    if (isRazorpayConfigured()) {
        return String(process.env.RAZORPAY_KEY_ID).startsWith('rzp_live_')
            ? 'razorpay_live'
            : 'razorpay_test';
    }
    if (isDemoPaymentAllowed()) {
        return 'demo';
    }
    return 'unconfigured';
}

function getRazorpayClient() {
    if (!isRazorpayConfigured()) return null;
    const keyFingerprint = `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`;
    if (!razorpayInstance || razorpayKeyCache !== keyFingerprint) {
        razorpayInstance = new Razorpay({
            key_id: process.env.RAZORPAY_KEY_ID,
            key_secret: process.env.RAZORPAY_KEY_SECRET,
        });
        razorpayKeyCache = keyFingerprint;
    }
    return razorpayInstance;
}

/**
 * Authoritative server-side order pricing breakdown.
 */
function computeOrderTotals(basePrice, hasReferralDiscount = false) {
    const numericBasePrice = Math.max(0, Math.round(Number(basePrice || 0)));
    const tax = Math.round(numericBasePrice * GST_RATE);
    const discount = hasReferralDiscount ? Math.min(REFERRAL_DISCOUNT_INR, numericBasePrice + tax) : 0;
    const total = Math.max(0, numericBasePrice + tax - discount);

    return {
        basePrice: numericBasePrice,
        tax,
        discount,
        total,
        currency: 'INR',
    };
}

/**
 * Creates a Razorpay order (or signed demo order when allowed outside production).
 */
async function createOrder(amountInRupees, receiptId) {
    const mode = getPaymentMode();
    const amountInPaise = Math.round(Number(amountInRupees) * 100);

    if (mode === 'razorpay_live' || mode === 'razorpay_test') {
        const client = getRazorpayClient();
        const order = await client.orders.create({
            amount: amountInPaise,
            currency: 'INR',
            receipt: receiptId,
        });
        return { ...order, demoMode: false, mode };
    }

    if (mode === 'demo') {
        const orderId = `order_demo_${crypto.randomBytes(6).toString('hex')}`;
        const demoSecret = crypto.randomBytes(16).toString('hex');
        return {
            id: orderId,
            amount: amountInPaise,
            currency: 'INR',
            receipt: receiptId,
            status: 'created',
            demoMode: true,
            mode,
            demoSecret,
        };
    }

    const err = new Error('Online payment gateway is not configured on the server.');
    err.status = 503;
    throw err;
}

function generateDemoSignature(orderId, paymentId, demoSecret) {
    return crypto
        .createHmac('sha256', demoSecret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');
}

/**
 * Timing-safe HMAC-SHA256 verification of Razorpay (or non-production demo) payment signature.
 */
function verifyPaymentSignature(orderId, paymentId, signature, demoSecret = null) {
    if (!orderId || !paymentId || !signature) return false;

    const secret = isRazorpayConfigured()
        ? process.env.RAZORPAY_KEY_SECRET
        : (isDemoPaymentAllowed() ? demoSecret : null);

    if (!secret) {
        const err = new Error('Payment signature verification secret is unavailable.');
        err.status = 503;
        throw err;
    }

    const expected = crypto
        .createHmac('sha256', secret)
        .update(`${orderId}|${paymentId}`)
        .digest('hex');

    const expectedBuf = Buffer.from(expected, 'utf8');
    const actualBuf = Buffer.from(String(signature), 'utf8');
    if (expectedBuf.length !== actualBuf.length) return false;

    return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

function isWebhookConfigured() {
    return !isPlaceholder(process.env.RAZORPAY_WEBHOOK_SECRET);
}

/**
 * Verifies Razorpay webhook payload signature (HMAC-SHA256 using RAZORPAY_WEBHOOK_SECRET).
 */
function verifyWebhookSignature(rawBody, signature) {
    if (!rawBody || !signature) return false;
    if (!isWebhookConfigured()) {
        const err = new Error('Razorpay webhook secret is not configured.');
        err.status = 503;
        throw err;
    }

    const expected = crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');

    const expectedBuf = Buffer.from(expected, 'utf8');
    const actualBuf = Buffer.from(String(signature), 'utf8');
    if (expectedBuf.length !== actualBuf.length) return false;

    return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

async function createRazorpayRefund(paymentId, amountInRupees = null) {
    if (!isRazorpayConfigured()) {
        return { id: `rfnd_local_${crypto.randomBytes(6).toString('hex')}`, status: 'processed', simulated: true };
    }
    const client = getRazorpayClient();
    const params = amountInRupees ? { amount: Math.round(Number(amountInRupees) * 100) } : {};
    return client.payments.refund(paymentId, params);
}

module.exports = {
    GST_RATE,
    REFERRAL_DISCOUNT_INR,
    isProductionEnv,
    isRazorpayConfigured,
    isWebhookConfigured,
    isDemoPaymentAllowed,
    getPaymentMode,
    computeOrderTotals,
    createOrder,
    generateDemoSignature,
    verifyPaymentSignature,
    verifyWebhookSignature,
    createRazorpayRefund,
};
