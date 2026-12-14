const reviewModel = require('../../database/reviews/reviewModel');
const courseModel = require('../../database/courses/courseModel');
const studentModel = require('../../database/students/studentProfile');

function toPublicReviewPayload(review) {
    if (!review) return null;
    return {
        id: review.id,
        courseId: review.courseId,
        courseTitle: review.courseTitle || '',
        studentName: review.studentName || 'Student',
        rating: Math.max(1, Math.min(5, Number(review.rating || 5))),
        comment: review.comment || '',
        createdAt: review.createdAt || null,
    };
}

async function recalculateCourseRating(courseId) {
    const reviews = await reviewModel.getReviewsByCourse(courseId);
    const reviewsCnt = reviews.length;
    const avg = reviewsCnt > 0
        ? Number((reviews.reduce((sum, r) => sum + Number(r.rating || 5), 0) / reviewsCnt).toFixed(1))
        : 0;

    await courseModel.updateCourse(courseId, {
        rating: avg,
        reviewsCnt,
    });
}

exports.getReviewsByCourse = async (req, res) => {
    try {
        const reviews = await reviewModel.getReviewsByCourse(req.params.courseId);
        return res.status(200).json({ data: reviews.map(toPublicReviewPayload) });
    } catch (error) {
        console.error('getReviewsByCourse error:', error);
        return res.status(500).json({ error: 'Failed to fetch reviews' });
    }
};

exports.createReview = async (req, res) => {
    try {
        const { courseId, rating, comment } = req.body;
        const uid = req.user.uid;

        if (!courseId || !comment || !String(comment).trim()) {
            return res.status(400).json({ error: 'courseId and comment are required.' });
        }

        const student = await studentModel.getStudentProfile(uid);
        if (!student) {
            return res.status(404).json({ error: 'Student profile not found.' });
        }
        const enrolled = Array.isArray(student.enrolledCourses) && student.enrolledCourses.includes(courseId);
        if (!enrolled && student.role !== 'admin' && student.role !== 'superadmin') {
            return res.status(403).json({ error: 'Only enrolled students can review a course.' });
        }

        const course = await courseModel.getCourseById(courseId);
        if (!course) {
            return res.status(404).json({ error: 'Course not found.' });
        }

        const numericRating = rating === undefined ? 5 : Number(rating);
        if (!Number.isFinite(numericRating) || numericRating < 1 || numericRating > 5) {
            return res.status(400).json({ error: 'Rating must be a number between 1 and 5.' });
        }

        const created = await reviewModel.createReview({
            uid,
            studentName: student.displayName || 'Student',
            courseId,
            courseTitle: course.title,
            rating: Math.round(numericRating),
            comment: String(comment).trim(),
        });

        await recalculateCourseRating(courseId);

        return res.status(201).json({ message: 'Review submitted', data: created });
    } catch (error) {
        console.error('createReview error:', error);
        return res.status(500).json({ error: 'Failed to submit review' });
    }
};

exports.getAllReviews = async (req, res) => {
    try {
        const reviews = await reviewModel.getAllReviews();
        return res.status(200).json({ data: reviews });
    } catch (error) {
        console.error('getAllReviews error:', error);
        return res.status(500).json({ error: 'Failed to load reviews' });
    }
};

exports.deleteReview = async (req, res) => {
    try {
        const all = await reviewModel.getAllReviews();
        const target = all.find((r) => r.id === req.params.id);
        if (!target) {
            return res.status(404).json({ error: 'Review not found.' });
        }

        await reviewModel.deleteReview(req.params.id);
        if (target.courseId) {
            await recalculateCourseRating(target.courseId).catch(() => {});
        }
        return res.status(200).json({ message: 'Review deleted successfully' });
    } catch (error) {
        console.error('deleteReview error:', error);
        return res.status(500).json({ error: 'Failed to delete review' });
    }
};

exports.toPublicReviewPayload = toPublicReviewPayload;
