const { getDb, serverTimestamp } = require('../../backend/config/firebase');

const QUIZZES_COLLECTION = 'quizzes';

function requireDb() {
    const db = getDb();
    if (!db) throw new Error('Database not initialized');
    return db;
}

const createOrUpdateQuiz = async (courseId, quizData) => {
    const db = requireDb();
    const payload = {
        courseId,
        title: quizData.title || 'Course Assessment',
        passingScore: Number(quizData.passingScore ?? 40),
        questions: Array.isArray(quizData.questions) ? quizData.questions : [],
        updatedAt: serverTimestamp(),
    };
    await db.collection(QUIZZES_COLLECTION).doc(courseId).set(payload, { merge: true });
    return { id: courseId, ...payload };
};

const getQuizByCourseId = async (courseId) => {
    const db = requireDb();
    const directDoc = await db.collection(QUIZZES_COLLECTION).doc(courseId).get();
    if (directDoc.exists) {
        return { id: directDoc.id, ...directDoc.data() };
    }

    const snapshot = await db.collection(QUIZZES_COLLECTION).where('courseId', '==', courseId).limit(1).get();
    if (snapshot.empty) return null;
    const doc = snapshot.docs[0];
    return { id: doc.id, ...doc.data() };
};

module.exports = { createOrUpdateQuiz, getQuizByCourseId };
