const { getDb, serverTimestamp } = require('../../backend/config/firebase');

const CERTIFICATES_COLLECTION = 'certificates';

function requireDb() {
    const db = requireDbInternal();
    return db;
}

function requireDbInternal() {
    const db = getDb();
    if (!db) throw new Error('Database not initialized');
    return db;
}

const createCertificateRecord = async (certId, certData) => {
    const db = requireDb();
    const payload = {
        ...certData,
        certificateId: certId,
        requestedAt: certData.requestedAt || serverTimestamp(),
    };
    await db.collection(CERTIFICATES_COLLECTION).doc(certId).set(payload);
    return { id: certId, ...payload };
};

const getCertificate = async (certId) => {
    const db = requireDb();
    const doc = await db.collection(CERTIFICATES_COLLECTION).doc(certId).get();
    if (!doc.exists) return null;
    return { id: doc.id, ...doc.data() };
};

const findCertificateByUserAndCourse = async (uid, courseId) => {
    const db = requireDb();
    const snapshot = await db.collection(CERTIFICATES_COLLECTION)
        .where('uid', '==', uid)
        .where('courseId', '==', courseId)
        .limit(1)
        .get();
    if (snapshot.empty) return null;
    const doc = snapshot.docs[0];
    return { id: doc.id, ...doc.data() };
};

const updateCertificate = async (certId, updates) => {
    const db = requireDb();
    await db.collection(CERTIFICATES_COLLECTION).doc(certId).set({
        ...updates,
        updatedAt: serverTimestamp(),
    }, { merge: true });
    return getCertificate(certId);
};

const getCertificatesByStudent = async (uid) => {
    const db = requireDb();
    const snapshot = await db.collection(CERTIFICATES_COLLECTION).where('uid', '==', uid).get();
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
};

const getAllCertificates = async (statusFilter) => {
    const db = requireDb();
    const snapshot = await db.collection(CERTIFICATES_COLLECTION).get();
    let certs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    if (statusFilter) {
        certs = certs.filter((c) => c.status === statusFilter);
    }
    return certs;
};

module.exports = {
    createCertificateRecord,
    getCertificate,
    findCertificateByUserAndCourse,
    updateCertificate,
    getCertificatesByStudent,
    getAllCertificates,
};
