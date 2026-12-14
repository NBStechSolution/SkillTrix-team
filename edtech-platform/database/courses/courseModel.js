const { getDb, serverTimestamp, incrementValue } = require('../../backend/config/firebase');

const COURSES_COLLECTION = 'courses';

function requireDb() {
    const db = getDb();
    if (!db) throw new Error('Database not initialized');
    return db;
}

function isPublishedStatus(status) {
    return typeof status === 'string' && status.trim().toLowerCase() === 'published';
}

const createCourse = async (courseData) => {
    const db = requireDb();
    const payload = {
        ...courseData,
        price: Number(courseData.price || 0),
        enrolled: Number(courseData.enrolled || 0),
        rating: Number(courseData.rating || 0),
        reviewsCnt: Number(courseData.reviewsCnt || 0),
        status: typeof courseData.status === 'string' && courseData.status.trim() ? courseData.status.trim() : 'Draft',
        modules: Array.isArray(courseData.modules) ? courseData.modules : [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
    };
    const docRef = await db.collection(COURSES_COLLECTION).add(payload);
    return { id: docRef.id, ...payload };
};

function normalizeCourseDoc(id, data = {}) {
    return {
        ...data,
        id,
        title: typeof data.title === 'string' && data.title.trim() ? data.title : 'Untitled Course',
        description: typeof data.description === 'string' ? data.description : '',
        category: typeof data.category === 'string' && data.category.trim() ? data.category : 'General',
        instructor: typeof data.instructor === 'string' && data.instructor.trim() ? data.instructor : 'SkillTrix Instructor',
        theme: typeof data.theme === 'string' && data.theme.trim() ? data.theme : 'bg-indigo',
        status: typeof data.status === 'string' && data.status.trim() ? data.status.trim() : 'Unpublished',
        price: Number.isFinite(Number(data.price)) ? Number(data.price) : 0,
        rating: Number.isFinite(Number(data.rating)) ? Number(data.rating) : 0,
        reviewsCnt: Number.isFinite(Number(data.reviewsCnt)) ? Number(data.reviewsCnt) : 0,
        enrolled: Number.isFinite(Number(data.enrolled)) ? Number(data.enrolled) : 0,
        modules: Array.isArray(data.modules) ? data.modules : [],
    };
}

const getAllCourses = async ({ category, search, includeDrafts = false } = {}) => {
    const db = requireDb();
    const snapshot = await db.collection(COURSES_COLLECTION).get();
    let courses = snapshot.docs.map((doc) => normalizeCourseDoc(doc.id, doc.data()));

    if (!includeDrafts) {
        courses = courses.filter((c) => isPublishedStatus(c.status));
    }
    if (category && category !== 'All') {
        courses = courses.filter((c) => String(c.category || '').toLowerCase() === String(category).toLowerCase());
    }
    if (search) {
        const q = String(search).toLowerCase();
        courses = courses.filter((c) =>
            String(c.title || '').toLowerCase().includes(q) ||
            String(c.description || '').toLowerCase().includes(q) ||
            String(c.instructor || '').toLowerCase().includes(q)
        );
    }

    return courses;
};

const getCourseById = async (courseId) => {
    const db = requireDb();
    const doc = await db.collection(COURSES_COLLECTION).doc(courseId).get();
    if (!doc.exists) return null;
    return normalizeCourseDoc(doc.id, doc.data());
};

const updateCourse = async (courseId, updates) => {
    const db = requireDb();
    const payload = { ...updates, updatedAt: serverTimestamp() };
    if (updates.price !== undefined) payload.price = Number(updates.price);
    await db.collection(COURSES_COLLECTION).doc(courseId).update(payload);
    return getCourseById(courseId);
};

const deleteCourse = async (courseId) => {
    const db = requireDb();
    await db.collection(COURSES_COLLECTION).doc(courseId).delete();
};

const incrementCourseEnrollment = async (courseId) => {
    const db = requireDb();
    await db.collection(COURSES_COLLECTION).doc(courseId).set({
        enrolled: incrementValue(1),
        updatedAt: serverTimestamp(),
    }, { merge: true });
};

module.exports = {
    isPublishedStatus,
    createCourse,
    getAllCourses,
    getCourseById,
    updateCourse,
    deleteCourse,
    incrementCourseEnrollment,
};
