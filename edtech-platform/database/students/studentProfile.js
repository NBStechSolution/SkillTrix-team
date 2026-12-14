const { getDb, serverTimestamp, arrayUnion } = require('../../backend/config/firebase');
const generateStudentID = require('../../utils/generateStudentID');

const STUDENTS_COLLECTION = 'students';
const COUNTERS_COLLECTION = 'counters';

function requireDb() {
    const db = getDb();
    if (!db) throw new Error('Database not initialized');
    return db;
}

async function generateNextStudentId() {
    const db = requireDb();
    const counterRef = db.collection(COUNTERS_COLLECTION).doc('students');

    if (typeof db.runTransaction === 'function') {
        const nextCount = await db.runTransaction(async (tx) => {
            const snap = await tx.get(counterRef);
            const current = snap.exists ? (snap.data().count || 0) : 0;
            tx.set(counterRef, { count: current + 1 }, { merge: true });
            return current;
        });
        return generateStudentID(nextCount);
    }

    const snap = await db.collection(STUDENTS_COLLECTION).get();
    return generateStudentID(snap.size || 0);
}

const createStudentProfile = async (uid, data) => {
    const db = requireDb();
    const record = {
        ...data,
        uid,
        createdAt: data.createdAt || serverTimestamp(),
        updatedAt: serverTimestamp(),
    };
    await db.collection(STUDENTS_COLLECTION).doc(uid).set(record, { merge: true });
    return { id: uid, ...record };
};

const USERS_COLLECTION = 'users';

function normalizeStudentDoc(uid, data = {}, extra = {}) {
    const fallbackName = data.email ? String(data.email).split('@')[0] : '';
    const displayName = String(data.displayName || data.name || fallbackName || 'Student').trim();
    return {
        ...data,
        id: uid,
        uid: data.uid || uid,
        email: data.email || '',
        displayName,
        phone: data.phone || null,
        role: data.role || 'student',
        myReferralCode: data.myReferralCode || null,
        appliedReferral: data.appliedReferral || null,
        enrolledCourses: Array.isArray(data.enrolledCourses) ? data.enrolledCourses : [],
        certificates: Array.isArray(data.certificates) ? data.certificates : [],
        averageScore: Number.isFinite(Number(data.averageScore)) ? Number(data.averageScore) : 0,
        rank: data.rank || 'Pending',
        ...extra,
    };
}

async function seedBaseFromLegacyUserIfNeeded(db, uid) {
    const existingStudent = await db.collection(STUDENTS_COLLECTION).doc(uid).get();
    if (existingStudent.exists) return {};
    const legacyDoc = await db.collection(USERS_COLLECTION).doc(uid).get();
    if (!legacyDoc.exists) return {};
    const normalized = normalizeStudentDoc(uid, legacyDoc.data());
    delete normalized.id;
    delete normalized.legacyUsersSource;
    return {
        ...normalized,
        studentId: normalized.studentId || (await generateNextStudentId()),
        createdAt: legacyDoc.data()?.createdAt || serverTimestamp(),
    };
}

const getStudentProfile = async (uid) => {
    const db = requireDb();
    const doc = await db.collection(STUDENTS_COLLECTION).doc(uid).get();
    if (doc.exists) {
        return normalizeStudentDoc(doc.id, doc.data());
    }
    const legacyDoc = await db.collection(USERS_COLLECTION).doc(uid).get();
    if (!legacyDoc.exists) return null;
    return normalizeStudentDoc(legacyDoc.id, legacyDoc.data(), { legacyUsersSource: true });
};

const updateStudentProfile = async (uid, updates) => {
    const db = requireDb();
    const legacyBase = await seedBaseFromLegacyUserIfNeeded(db, uid);
    const payload = { ...legacyBase, ...updates, updatedAt: serverTimestamp() };
    await db.collection(STUDENTS_COLLECTION).doc(uid).set(payload, { merge: true });
    return getStudentProfile(uid);
};

const getAllStudents = async () => {
    const db = requireDb();
    const [studentsSnap, usersSnap] = await Promise.all([
        db.collection(STUDENTS_COLLECTION).get(),
        db.collection(USERS_COLLECTION).get().catch(() => ({ docs: [] })),
    ]);

    const merged = new Map();
    usersSnap.docs.forEach((doc) => {
        const data = doc.data() || {};
        const key = data.uid || doc.id;
        merged.set(key, normalizeStudentDoc(key, data, { legacyUsersSource: true }));
    });
    studentsSnap.docs.forEach((doc) => {
        const data = doc.data() || {};
        const key = data.uid || doc.id;
        const legacy = merged.get(key) || {};
        merged.set(key, normalizeStudentDoc(doc.id, { ...legacy, ...data }, { legacyUsersSource: false }));
    });

    return Array.from(merged.values());
};

const getStudentByReferralCode = async (code) => {
    const db = requireDb();
    const normalized = String(code || '').trim().toUpperCase();
    if (!normalized) return null;
    const snapshot = await db.collection(STUDENTS_COLLECTION)
        .where('myReferralCode', '==', normalized)
        .limit(1)
        .get();
    if (!snapshot.empty) {
        const doc = snapshot.docs[0];
        return normalizeStudentDoc(doc.id, doc.data());
    }
    const legacySnapshot = await db.collection(USERS_COLLECTION)
        .where('myReferralCode', '==', normalized)
        .limit(1)
        .get();
    if (legacySnapshot.empty) return null;
    const legacyDoc = legacySnapshot.docs[0];
    return normalizeStudentDoc(legacyDoc.id, legacyDoc.data(), { legacyUsersSource: true });
};

const enrollStudentInCourse = async (uid, courseId) => {
    const db = requireDb();
    const legacyBase = await seedBaseFromLegacyUserIfNeeded(db, uid);
    await db.collection(STUDENTS_COLLECTION).doc(uid).set({
        ...legacyBase,
        uid,
        enrolledCourses: arrayUnion(courseId),
        updatedAt: serverTimestamp(),
    }, { merge: true });
};

const addCertificateToStudent = async (uid, certificateId) => {
    const db = requireDb();
    const legacyBase = await seedBaseFromLegacyUserIfNeeded(db, uid);
    await db.collection(STUDENTS_COLLECTION).doc(uid).set({
        ...legacyBase,
        uid,
        certificates: arrayUnion(certificateId),
        updatedAt: serverTimestamp(),
    }, { merge: true });
};

module.exports = {
    generateNextStudentId,
    createStudentProfile,
    getStudentProfile,
    updateStudentProfile,
    getAllStudents,
    getStudentByReferralCode,
    enrollStudentInCourse,
    addCertificateToStudent,
};
