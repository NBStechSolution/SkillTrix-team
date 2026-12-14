const { getDb, serverTimestamp } = require('../../backend/config/firebase');

const PROGRESS_COLLECTION = 'student_progress';
const NOTES_COLLECTION = 'student_notes';

function requireDb() {
    const db = getDb();
    if (!db) throw new Error('Database not initialized');
    return db;
}

const getCourseProgress = async (uid, courseId) => {
    const db = requireDb();
    const doc = await db.collection(PROGRESS_COLLECTION).doc(`${uid}_${courseId}`).get();
    if (!doc.exists) {
        return { uid, courseId, completedLessons: [], lastLessonId: null, timestamp: 0, progressPercent: 0 };
    }
    return { id: doc.id, ...doc.data() };
};

const saveCourseProgress = async (uid, courseId, data) => {
    const db = requireDb();
    const ref = db.collection(PROGRESS_COLLECTION).doc(`${uid}_${courseId}`);
    const payload = {
        uid,
        courseId,
        ...data,
        lastUpdated: serverTimestamp(),
    };
    await ref.set(payload, { merge: true });
    return getCourseProgress(uid, courseId);
};

const getAllProgressByStudent = async (uid) => {
    const db = requireDb();
    const snapshot = await db.collection(PROGRESS_COLLECTION).where('uid', '==', uid).get();
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
};

const getStudentNotes = async (uid, courseId) => {
    const db = requireDb();
    const doc = await db.collection(NOTES_COLLECTION).doc(`${uid}_${courseId}`).get();
    if (!doc.exists) return { uid, courseId, content: '' };
    return { id: doc.id, ...doc.data() };
};

const saveStudentNotes = async (uid, courseId, content) => {
    const db = requireDb();
    const payload = {
        uid,
        courseId,
        content: String(content || ''),
        updatedAt: serverTimestamp(),
    };
    await db.collection(NOTES_COLLECTION).doc(`${uid}_${courseId}`).set(payload, { merge: true });
    return payload;
};

module.exports = {
    getCourseProgress,
    saveCourseProgress,
    getAllProgressByStudent,
    getStudentNotes,
    saveStudentNotes,
};
