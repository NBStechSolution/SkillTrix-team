const courseModel = require('../../database/courses/courseModel');
const modulesModel = require('../../database/courses/modulesModel');
const studentModel = require('../../database/students/studentProfile');
const reviewModel = require('../../database/reviews/reviewModel');
const { toPublicReviewPayload } = require('./reviewController');
const { hasAdminPrivileges } = require('../middleware/adminMiddleware');
const { ensureStarterCatalog } = require('../config/seedData');

function countTotalLessons(course) {
    if (!course || !Array.isArray(course.modules)) return 0;
    return course.modules.reduce((sum, mod) => sum + (Array.isArray(mod.lessons) ? mod.lessons.length : 0), 0);
}

function isValidLessonMediaUrl(raw) {
    if (typeof raw !== 'string') return false;
    const trimmed = raw.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('/') && trimmed.length > 1) return true;
    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch (_) {
        return false;
    }
}

function isUsableLesson(lesson) {
    if (!lesson || typeof lesson !== 'object') return false;
    const title = typeof lesson.title === 'string' ? lesson.title.trim() : '';
    if (title.length < 2) return false;
    const type = typeof lesson.type === 'string' ? lesson.type.trim().toLowerCase() : 'video';
    if (type === 'article' || type === 'text' || type === 'reading') {
        const body = String(lesson.content || lesson.summary || '').trim();
        return body.length >= 10;
    }
    if (type === 'resource' || type === 'pdf' || type === 'link') {
        return isValidLessonMediaUrl(lesson.resourceUrl || lesson.pdfUrl || lesson.videoUrl || '')
            || String(lesson.summary || '').trim().length >= 10;
    }
    // Default video lesson must reference a usable http(s)/root-relative video URL
    return isValidLessonMediaUrl(lesson.videoUrl || '');
}

function countUsableLessons(course) {
    if (!course || !Array.isArray(course.modules)) return 0;
    return course.modules.reduce((sum, mod) => {
        const lessons = Array.isArray(mod?.lessons) ? mod.lessons : [];
        return sum + lessons.filter(isUsableLesson).length;
    }, 0);
}

function hasUsableCurriculum(course) {
    return countUsableLessons(course) > 0;
}

function looksLikePastedAdminDom(text = '') {
    const t = String(text || '');
    return /SkillTrix Logo\s+ADMIN/i.test(t) || /Curriculum Lessons.*Final Quiz Builder/i.test(t);
}

function validateCourseForPublish(courseData = {}) {
    const errors = [];
    const title = String(courseData.title || '').trim();
    const description = String(courseData.description || '').trim();
    const category = String(courseData.category || '').trim();
    const instructor = String(courseData.instructor || '').trim();
    const numericPrice = Number(courseData.price);

    if (title.length < 3) errors.push('Course title must be at least 3 characters.');
    if (description.length < 10) errors.push('Course description must be at least 10 characters.');
    if (looksLikePastedAdminDom(description)) {
        errors.push('Course description appears to contain pasted admin interface text. Please write a student-facing summary.');
    }
    if (!category) errors.push('Course category is required.');
    if (!instructor || instructor.length < 2) errors.push('Instructor name is required.');
    if (courseData.price === undefined || courseData.price === '' || Number.isNaN(numericPrice) || numericPrice < 0) {
        errors.push('Course price must be a non-negative number (0 for free).');
    }

    const modules = Array.isArray(courseData.modules) ? courseData.modules : [];
    const nonEmptyModules = modules.filter((m) => m && typeof m.title === 'string' && m.title.trim().length > 0);
    if (nonEmptyModules.length === 0) {
        errors.push('Published courses require at least one valid module with a title.');
    }

    const totalLessons = countTotalLessons({ modules });
    const usableLessons = countUsableLessons({ modules });
    if (totalLessons === 0) {
        errors.push('Published courses require at least one lesson.');
    } else if (usableLessons === 0) {
        errors.push('Published courses require at least one usable lesson with valid content (such as a valid video URL or article text).');
    }

    return errors;
}

function sanitizePublicModules(modules) {
    if (!Array.isArray(modules)) return [];
    return modules.map((mod) => ({
        id: mod?.id || '',
        title: mod?.title || 'Module',
        lessons: Array.isArray(mod?.lessons)
            ? mod.lessons.map((lesson) => ({
                id: lesson?.id || '',
                title: lesson?.title || 'Lesson',
                duration: lesson?.duration || '',
                summary: lesson?.summary || '',
                type: lesson?.type || 'video',
            }))
            : [],
    }));
}

function toPublicCoursePayload(course) {
    if (!course) return null;
    const rawThumb = typeof course.thumbnailUrl === 'string' ? course.thumbnailUrl.trim() : '';
    const safeThumb = /^https?:\/\//i.test(rawThumb) ? rawThumb : '';
    const lessonCount = countTotalLessons(course);
    return {
        id: course.id,
        title: course.title,
        description: course.description,
        category: course.category,
        instructor: course.instructor,
        theme: course.theme,
        status: course.status,
        price: Number(course.price || 0),
        rating: Number(course.rating || 0),
        reviewsCnt: Number(course.reviewsCnt || 0),
        enrolled: Number(course.enrolled || 0),
        thumbnailUrl: safeThumb,
        lessonCount,
        usableLessonCount: countUsableLessons(course),
        curriculumAvailable: countUsableLessons(course) > 0,
        outcomes: Array.isArray(course.outcomes) ? course.outcomes : [],
        modules: sanitizePublicModules(course.modules),
    };
}

async function isEnrolledOrAdmin(uid, courseId) {
    const profile = await studentModel.getStudentProfile(uid);
    if (!profile) return false;
    if (profile.role === 'admin' || profile.role === 'superadmin') return true;
    return Array.isArray(profile.enrolledCourses) && profile.enrolledCourses.includes(courseId);
}

exports.getAllCourses = async (req, res) => {
    try {
        await ensureStarterCatalog();
        const { category, search, includeDrafts } = req.query;
        const wantsDrafts = includeDrafts === 'true';

        if (wantsDrafts) {
            if (!req.user) {
                return res.status(401).json({ error: 'Unauthorized', message: 'Authentication required to view draft courses.' });
            }
            const adminCheck = await hasAdminPrivileges(req.user);
            if (!adminCheck.isAdmin) {
                return res.status(adminCheck.status === 404 ? 403 : adminCheck.status).json({
                    error: 'Forbidden',
                    message: 'Admin privileges required to view draft courses.',
                });
            }
        }

        const courses = await courseModel.getAllCourses({
            category,
            search,
            includeDrafts: wantsDrafts,
        });
        return res.status(200).json({
            data: wantsDrafts ? courses : courses.map(toPublicCoursePayload),
        });
    } catch (error) {
        console.error('getAllCourses error:', error);
        return res.status(500).json({ error: 'Failed to fetch courses' });
    }
};

exports.getCourseById = async (req, res) => {
    try {
        await ensureStarterCatalog();
        const course = await courseModel.getCourseById(req.params.id);
        if (!course) {
            return res.status(404).json({ error: 'Course not found' });
        }

        const isPublished = courseModel.isPublishedStatus(course.status);
        const adminCheck = req.user ? await hasAdminPrivileges(req.user) : { isAdmin: false };
        if (!isPublished && !adminCheck.isAdmin) {
            return res.status(404).json({ error: 'Course not found' });
        }

        const canAccessFullContent = Boolean(
            adminCheck.isAdmin ||
            (req.user && await isEnrolledOrAdmin(req.user.uid, course.id))
        );

        const rawReviews = await reviewModel.getReviewsByCourse(req.params.id);
        const reviews = rawReviews.map(toPublicReviewPayload);
        const coursePayload = canAccessFullContent ? course : toPublicCoursePayload(course);
        const lessonCount = countTotalLessons(course);
        const curriculumAvailable = hasUsableCurriculum(course);
        return res.status(200).json({
            data: {
                ...coursePayload,
                lessonCount,
                usableLessonCount: countUsableLessons(course),
                curriculumAvailable,
                isEnrolled: canAccessFullContent,
                reviews,
            },
        });
    } catch (error) {
        console.error('getCourseById error:', error);
        return res.status(500).json({ error: 'Error fetching course' });
    }
};

function validateOptionalHttpUrl(raw) {
    if (raw === undefined || raw === null) return '';
    const trimmed = String(raw).trim();
    if (!trimmed) return '';
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
            return trimmed;
        }
    } catch (_) {
        return null;
    }
    return null;
}

exports.createCourse = async (req, res) => {
    try {
        const { title, description, category, price, instructor, theme, status, modules, thumbnailUrl, outcomes } = req.body;
        const normalizedTitle = String(title || '').trim();
        const normalizedDesc = String(description || '').trim();
        const normalizedCategory = String(category || '').trim();
        const normalizedInstructor = String(instructor || '').trim();
        const numericPrice = price !== undefined && price !== '' ? Number(price) : 0;

        if (!normalizedTitle || price === undefined || !normalizedCategory || !normalizedInstructor || (!normalizedDesc && status !== 'Draft')) {
            return res.status(400).json({ error: 'Title, description, category, price, and instructor are required.' });
        }
        if (Number(price) < 0 || Number.isNaN(Number(price))) {
            return res.status(400).json({ error: 'Course price must be a non-negative number.' });
        }

        const safeThumb = validateOptionalHttpUrl(thumbnailUrl);
        if (safeThumb === null) {
            return res.status(400).json({ error: 'Cover image URL must be a valid http(s) URL.' });
        }

        const safeModules = Array.isArray(modules) ? modules : [];
        const publishErrors = validateCourseForPublish({
            title: normalizedTitle,
            description: normalizedDesc,
            category: normalizedCategory,
            instructor: normalizedInstructor,
            price: numericPrice,
            modules: safeModules,
        });

        let targetStatus = 'Draft';
        const requestedPublished = typeof status === 'string' && status.trim().toLowerCase() === 'published';
        const requestedDraft = typeof status === 'string' && status.trim().toLowerCase() === 'draft';

        if (requestedPublished) {
            if (publishErrors.length > 0) {
                return res.status(400).json({
                    error: publishErrors[0],
                    validationErrors: publishErrors,
                });
            }
            targetStatus = 'Published';
        } else if (!requestedDraft && publishErrors.length === 0) {
            targetStatus = 'Published';
        }

        const created = await courseModel.createCourse({
            title: normalizedTitle,
            description: normalizedDesc,
            category: normalizedCategory,
            price: numericPrice,
            instructor: normalizedInstructor,
            theme: theme || 'bg-indigo',
            status: targetStatus,
            thumbnailUrl: safeThumb,
            outcomes: Array.isArray(outcomes) ? outcomes : [],
            modules: safeModules,
        });

        return res.status(201).json({ message: targetStatus === 'Published' ? 'Course published successfully' : 'Course draft saved successfully', id: created.id, data: created });
    } catch (error) {
        console.error('createCourse error:', error);
        return res.status(500).json({ error: 'Failed to create course' });
    }
};

exports.updateCourse = async (req, res) => {
    try {
        const existing = await courseModel.getCourseById(req.params.id);
        if (!existing) {
            return res.status(404).json({ error: 'Course not found' });
        }

        const allowed = ['title', 'description', 'category', 'price', 'instructor', 'theme', 'status', 'modules', 'thumbnailUrl', 'outcomes'];
        const updates = {};
        for (const key of allowed) {
            if (req.body[key] !== undefined) updates[key] = req.body[key];
        }
        if (updates.thumbnailUrl !== undefined) {
            const safeThumb = validateOptionalHttpUrl(updates.thumbnailUrl);
            if (safeThumb === null) {
                return res.status(400).json({ error: 'Cover image URL must be a valid http(s) URL.' });
            }
            updates.thumbnailUrl = safeThumb;
        }
        if (updates.price !== undefined && (Number(updates.price) < 0 || Number.isNaN(Number(updates.price)))) {
            return res.status(400).json({ error: 'Course price must be a non-negative number.' });
        }

        const merged = { ...existing, ...updates };
        if (courseModel.isPublishedStatus(merged.status)) {
            const publishErrors = validateCourseForPublish(merged);
            if (publishErrors.length > 0) {
                return res.status(400).json({
                    error: publishErrors[0],
                    validationErrors: publishErrors,
                });
            }
        }

        const updated = await courseModel.updateCourse(req.params.id, updates);
        return res.status(200).json({ message: 'Course updated successfully', data: updated });
    } catch (error) {
        console.error('updateCourse error:', error);
        return res.status(500).json({ error: 'Failed to update course' });
    }
};

exports.deleteCourse = async (req, res) => {
    try {
        const existing = await courseModel.getCourseById(req.params.id);
        if (!existing) {
            return res.status(404).json({ error: 'Course not found' });
        }
        await courseModel.deleteCourse(req.params.id);
        return res.status(200).json({ message: 'Course deleted successfully' });
    } catch (error) {
        console.error('deleteCourse error:', error);
        return res.status(500).json({ error: 'Failed to delete course' });
    }
};

exports.getCourseProgress = async (req, res) => {
    try {
        const courseId = req.params.id;
        const uid = req.user.uid;
        const allowed = await isEnrolledOrAdmin(uid, courseId);
        if (!allowed) {
            return res.status(403).json({ error: 'You are not enrolled in this course.' });
        }

        const progress = await modulesModel.getCourseProgress(uid, courseId);
        return res.status(200).json({ data: progress });
    } catch (error) {
        console.error('getCourseProgress error:', error);
        return res.status(500).json({ error: 'Failed to load course progress' });
    }
};

exports.updateCourseProgress = async (req, res) => {
    try {
        const courseId = req.params.id;
        const uid = req.user.uid;
        const allowed = await isEnrolledOrAdmin(uid, courseId);
        if (!allowed) {
            return res.status(403).json({ error: 'You are not enrolled in this course.' });
        }

        const course = await courseModel.getCourseById(courseId);
        if (!course) {
            return res.status(404).json({ error: 'Course not found' });
        }

        const current = await modulesModel.getCourseProgress(uid, courseId);
        const completedSet = new Set(Array.isArray(current.completedLessons) ? current.completedLessons : []);

        if (req.body.completedLessonId) {
            completedSet.add(String(req.body.completedLessonId));
        }

        const completedLessons = Array.from(completedSet);
        const totalLessons = countTotalLessons(course);
        const progressPercent = totalLessons > 0
            ? Math.min(100, Math.round((completedLessons.length / totalLessons) * 100))
            : (completedLessons.length > 0 ? 100 : (current.progressPercent || 0));

        const parsedTimestamp = req.body.timestamp !== undefined ? Number(req.body.timestamp) : Number(current.timestamp || 0);
        const safeTimestamp = Number.isFinite(parsedTimestamp) && parsedTimestamp >= 0 ? Math.floor(parsedTimestamp) : 0;

        const updated = await modulesModel.saveCourseProgress(uid, courseId, {
            completedLessons,
            lastLessonId: req.body.lastLessonId || current.lastLessonId || null,
            timestamp: safeTimestamp,
            progressPercent,
        });

        return res.status(200).json({ message: 'Progress saved', data: updated });
    } catch (error) {
        console.error('updateCourseProgress error:', error);
        return res.status(500).json({ error: 'Failed to save progress' });
    }
};

exports.getCourseNotes = async (req, res) => {
    try {
        const courseId = req.params.id;
        const uid = req.user.uid;
        const allowed = await isEnrolledOrAdmin(uid, courseId);
        if (!allowed) {
            return res.status(403).json({ error: 'You are not enrolled in this course.' });
        }

        const notes = await modulesModel.getStudentNotes(uid, courseId);
        return res.status(200).json({ data: notes });
    } catch (error) {
        console.error('getCourseNotes error:', error);
        return res.status(500).json({ error: 'Failed to fetch notes' });
    }
};

exports.saveCourseNotes = async (req, res) => {
    try {
        const courseId = req.params.id;
        const uid = req.user.uid;
        const allowed = await isEnrolledOrAdmin(uid, courseId);
        if (!allowed) {
            return res.status(403).json({ error: 'You are not enrolled in this course.' });
        }

        const saved = await modulesModel.saveStudentNotes(uid, courseId, req.body.content || '');
        return res.status(200).json({ message: 'Notes saved', data: saved });
    } catch (error) {
        console.error('saveCourseNotes error:', error);
        return res.status(500).json({ error: 'Failed to save notes' });
    }
};

exports.enrollCourse = async (req, res) => {
    try {
        await ensureStarterCatalog();
        const courseId = req.params.id;
        const uid = req.user.uid;

        const course = await courseModel.getCourseById(courseId);
        if (!course) {
            return res.status(404).json({ error: 'Course not found.' });
        }

        const isPublished = courseModel.isPublishedStatus(course.status);
        const adminCheck = await hasAdminPrivileges(req.user);
        if (!isPublished && !adminCheck.isAdmin) {
            return res.status(404).json({ error: 'Course not found.' });
        }

        const student = await studentModel.getStudentProfile(uid);
        if (student && Array.isArray(student.enrolledCourses) && student.enrolledCourses.includes(courseId)) {
            return res.status(200).json({ message: 'You are already enrolled in this course.', alreadyEnrolled: true, courseId });
        }

        const numericPrice = Number(course.price || 0);
        const allowHoldEnroll = process.env.ALLOW_PAYMENT_HOLD_ENROLL === 'true';
        if (numericPrice > 0 && !allowHoldEnroll && !adminCheck.isAdmin) {
            return res.status(402).json({
                error: 'Paid Course',
                message: 'Complete checkout to enroll in this paid course.',
            });
        }

        await studentModel.enrollStudentInCourse(uid, courseId);
        await courseModel.incrementCourseEnrollment(courseId);

        return res.status(200).json({
            message: 'Enrolled successfully! Course unlocked.',
            courseId,
            freeEnrollment: numericPrice === 0,
        });
    } catch (error) {
        console.error('enrollCourse error:', error);
        return res.status(500).json({ error: 'Failed to enroll in course' });
    }
};

exports.isEnrolledOrAdmin = isEnrolledOrAdmin;
exports.hasUsableCurriculum = hasUsableCurriculum;
exports.validateCourseForPublish = validateCourseForPublish;
exports.countUsableLessons = countUsableLessons;
