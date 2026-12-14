const { getDb, serverTimestamp } = require('../../backend/config/firebase');

const RESULTS_COLLECTION = 'quizResults';
const LEADERBOARD_COLLECTION = 'leaderboard';

function requireDb() {
    const db = getDb();
    if (!db) throw new Error('Database not initialized');
    return db;
}

function toTimestampMs(val) {
    if (!val) return 0;
    if (typeof val.toMillis === 'function') return val.toMillis();
    if (val instanceof Date) return val.getTime();
    const parsed = new Date(val).getTime();
    return Number.isNaN(parsed) ? 0 : parsed;
}

const saveQuizResult = async (resultData) => {
    const db = requireDb();
    const payload = {
        ...resultData,
        submittedAt: serverTimestamp(),
    };
    const docRef = await db.collection(RESULTS_COLLECTION).add(payload);
    return { id: docRef.id, ...payload };
};

const getLatestQuizResult = async (uid, courseId) => {
    const db = requireDb();
    const snapshot = await db.collection(RESULTS_COLLECTION)
        .where('uid', '==', uid)
        .where('courseId', '==', courseId)
        .get();

    if (snapshot.empty) return null;
    const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    docs.sort((a, b) => toTimestampMs(b.submittedAt) - toTimestampMs(a.submittedAt));
    return docs[0];
};

const getQuizResultsByStudent = async (uid) => {
    const db = requireDb();
    const snapshot = await db.collection(RESULTS_COLLECTION).where('uid', '==', uid).get();
    const docs = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    docs.sort((a, b) => toTimestampMs(b.submittedAt) - toTimestampMs(a.submittedAt));
    return docs;
};

const updateLeaderboardEntry = async (uid, entryData = {}) => {
    const db = requireDb();
    const payload = {
        uid,
        name: String(entryData.name || 'Student').trim() || 'Student',
        score: Number(entryData.score || 0),
        averageScore: Number(entryData.averageScore || 0),
        rank: String(entryData.rank || 'Bronze'),
        coursesCompleted: Number(entryData.coursesCompleted || 0),
        updatedAt: serverTimestamp(),
    };
    await db.collection(LEADERBOARD_COLLECTION).doc(uid).set(payload, { merge: true });
    return payload;
};

const getTopLeaderboard = async (limitCount = 20) => {
    const db = requireDb();
    const snapshot = await db.collection(LEADERBOARD_COLLECTION).get();
    const items = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
    items.sort((a, b) => Number(b.score || 0) - Number(a.score || 0));
    return items.slice(0, limitCount);
};

module.exports = {
    saveQuizResult,
    getLatestQuizResult,
    getQuizResultsByStudent,
    updateLeaderboardEntry,
    getTopLeaderboard,
};
