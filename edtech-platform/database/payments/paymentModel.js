const { getDb, serverTimestamp } = require('../../backend/config/firebase');

const ORDERS_COLLECTION = 'paymentOrders';
const PAYMENTS_COLLECTION = 'payments';

function requireDb() {
    const db = getDb();
    if (!db) throw new Error('Database not initialized');
    return db;
}

const createPaymentOrder = async (orderId, orderData) => {
    const db = requireDb();
    const payload = {
        ...orderData,
        orderId,
        status: orderData.status || 'created',
        createdAt: serverTimestamp(),
    };
    await db.collection(ORDERS_COLLECTION).doc(orderId).set(payload);
    return { id: orderId, ...payload };
};

const getPaymentOrder = async (orderId) => {
    const db = requireDb();
    const doc = await db.collection(ORDERS_COLLECTION).doc(orderId).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
};

const updatePaymentOrder = async (orderId, updates) => {
    const db = requireDb();
    await db.collection(ORDERS_COLLECTION).doc(orderId).set({
        ...updates,
        updatedAt: serverTimestamp(),
    }, { merge: true });
};

const recordPayment = async (paymentData) => {
    const db = requireDb();
    const payload = {
        ...paymentData,
        timestamp: serverTimestamp(),
    };
    const docRef = await db.collection(PAYMENTS_COLLECTION).add(payload);
    return { id: docRef.id, ...payload };
};

const getPaymentsByStudent = async (uid) => {
    const db = requireDb();
    const snapshot = await db.collection(PAYMENTS_COLLECTION).where('uid', '==', uid).get();
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
};

const getAllPayments = async () => {
    const db = requireDb();
    const snapshot = await db.collection(PAYMENTS_COLLECTION).get();
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
};

const getPaymentRecordById = async (identifier) => {
    const db = requireDb();
    const direct = await db.collection(PAYMENTS_COLLECTION).doc(identifier).get();
    if (direct.exists) return { id: direct.id, ...direct.data() };

    const byPaymentId = await db.collection(PAYMENTS_COLLECTION).where('paymentId', '==', identifier).get();
    if (!byPaymentId.empty) {
        const d = byPaymentId.docs[0];
        return { id: d.id, ...d.data() };
    }
    const byOrderId = await db.collection(PAYMENTS_COLLECTION).where('orderId', '==', identifier).get();
    if (!byOrderId.empty) {
        const d = byOrderId.docs[0];
        return { id: d.id, ...d.data() };
    }
    return null;
};

const updatePaymentRecord = async (docId, updates) => {
    const db = requireDb();
    await db.collection(PAYMENTS_COLLECTION).doc(docId).set({
        ...updates,
        updatedAt: serverTimestamp(),
    }, { merge: true });
    const updated = await db.collection(PAYMENTS_COLLECTION).doc(docId).get();
    return updated.exists ? { id: updated.id, ...updated.data() } : null;
};

module.exports = {
    createPaymentOrder,
    getPaymentOrder,
    updatePaymentOrder,
    recordPayment,
    getPaymentsByStudent,
    getAllPayments,
    getPaymentRecordById,
    updatePaymentRecord,
};
