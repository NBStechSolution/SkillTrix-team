const { getDb, serverTimestamp } = require('../../backend/config/firebase');

const REVIEWS_COLLECTION = 'reviews';

function requireDb() {
    const db = getDb();
    if (!db) throw new Error('Database not initialized');
    return db;
}

const createReview = async (reviewData) => {
    const db = requireDb();
    const payload = {
        ...reviewData,
        rating: Math.max(1, Math.min(5, Number(reviewData.rating || 5))),
        createdAt: serverTimestamp(),
    };
    const docRef = await db.collection(REVIEWS_COLLECTION).add(payload);
    return { id: docRef.id, ...payload };
};

const getReviewsByCourse = async (courseId) => {
    const db = requireDb();
    const snapshot = await db.collection(REVIEWS_COLLECTION).where('courseId', '==', courseId).get();
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
};

const getAllReviews = async () => {
    const db = requireDb();
    const snapshot = await db.collection(REVIEWS_COLLECTION).get();
    return snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
};

const deleteReview = async (reviewId) => {
    const db = requireDb();
    await db.collection(REVIEWS_COLLECTION).doc(reviewId).delete();
};

module.exports = { createReview, getReviewsByCourse, getAllReviews, deleteReview };
