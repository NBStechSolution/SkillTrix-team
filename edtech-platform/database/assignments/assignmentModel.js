const { getDb, serverTimestamp } = require('../../backend/config/firebase');

const ASSIGNMENTS_COLLECTION = 'assignments';
const SUBMISSIONS_COLLECTION = 'assignmentSubmissions';

function requireDb() {
    const db = getDb();
    if (!db) throw new Error('Database not initialized');
    return db;
}

const createAssignment = async ({ courseId, title, instructions, dueDate = null, maxScore = 100, createdBy = null }) => {
    const db = requireDb();
    const payload = {
        courseId,
        title,
        instructions,
        dueDate: dueDate || null,
        maxScore: Number(maxScore || 100),
        createdBy,
        createdAt: serverTimestamp(),
    };
    const docRef = await db.collection(ASSIGNMENTS_COLLECTION).add(payload);
    return { id: docRef.id, ...payload };
};

const getAssignmentsByCourse = async (courseId) => {
    const db = requireDb();
    const snap = await db.collection(ASSIGNMENTS_COLLECTION).where('courseId', '==', courseId).get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

const getAllAssignments = async () => {
    const db = requireDb();
    const snap = await db.collection(ASSIGNMENTS_COLLECTION).get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

const getAssignmentById = async (id) => {
    const db = requireDb();
    const doc = await db.collection(ASSIGNMENTS_COLLECTION).doc(id).get();
    return doc.exists ? { id: doc.id, ...doc.data() } : null;
};

const deleteAssignment = async (id) => {
    const db = requireDb();
    await db.collection(ASSIGNMENTS_COLLECTION).doc(id).delete();
};

const upsertSubmission = async ({ assignmentId, courseId, uid, studentName, submissionUrl = '', notes = '' }) => {
    const db = requireDb();
    const docId = `${assignmentId}_${uid}`;
    const payload = {
        assignmentId,
        courseId,
        uid,
        studentName,
        submissionUrl,
        notes,
        status: 'submitted',
        score: null,
        feedback: null,
        submittedAt: serverTimestamp(),
    };
    await db.collection(SUBMISSIONS_COLLECTION).doc(docId).set(payload, { merge: true });
    const saved = await db.collection(SUBMISSIONS_COLLECTION).doc(docId).get();
    return { id: saved.id, ...saved.data() };
};

const getSubmissionsByStudentAndCourse = async (uid, courseId) => {
    const db = requireDb();
    const snap = await db.collection(SUBMISSIONS_COLLECTION)
        .where('uid', '==', uid)
        .where('courseId', '==', courseId)
        .get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

const getAllSubmissions = async () => {
    const db = requireDb();
    const snap = await db.collection(SUBMISSIONS_COLLECTION).get();
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
};

const getSubmissionById = async (id) => {
    const db = requireDb();
    const doc = await db.collection(SUBMISSIONS_COLLECTION).doc(id).get();
    return doc.exists ? { id: doc.id, ...doc.data() } : null;
};

const gradeSubmission = async (id, { score, feedback = '', gradedBy = null }) => {
    const db = requireDb();
    await db.collection(SUBMISSIONS_COLLECTION).doc(id).set({
        score: Number(score),
        feedback: String(feedback || '').trim(),
        gradedBy,
        status: 'graded',
        gradedAt: serverTimestamp(),
    }, { merge: true });
    const updated = await db.collection(SUBMISSIONS_COLLECTION).doc(id).get();
    return updated.exists ? { id: updated.id, ...updated.data() } : null;
};

module.exports = {
    createAssignment,
    getAssignmentsByCourse,
    getAllAssignments,
    getAssignmentById,
    deleteAssignment,
    upsertSubmission,
    getSubmissionsByStudentAndCourse,
    getAllSubmissions,
    getSubmissionById,
    gradeSubmission,
};
