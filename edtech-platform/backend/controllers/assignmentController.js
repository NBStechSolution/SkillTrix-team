const assignmentModel = require('../../database/assignments/assignmentModel');
const studentModel = require('../../database/students/studentProfile');
const courseModel = require('../../database/courses/courseModel');

async function hasCourseAccess(uid, courseId) {
    const profile = await studentModel.getStudentProfile(uid);
    if (!profile) return { allowed: false, profile: null };
    if (profile.role === 'admin' || profile.role === 'superadmin') return { allowed: true, profile };
    const enrolled = Array.isArray(profile.enrolledCourses) && profile.enrolledCourses.includes(courseId);
    return { allowed: enrolled, profile };
}

function validateOptionalHttpUrl(raw) {
    const trimmed = String(raw || '').trim();
    if (!trimmed) return '';
    try {
        const parsed = new URL(trimmed);
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return trimmed;
    } catch (_) {
        return null;
    }
    return null;
}

exports.getCourseAssignments = async (req, res) => {
    try {
        const { courseId } = req.params;
        const { allowed } = await hasCourseAccess(req.user.uid, courseId);
        if (!allowed) {
            return res.status(403).json({ error: 'Enroll in this course to view assignments.' });
        }

        const [assignments, mySubs] = await Promise.all([
            assignmentModel.getAssignmentsByCourse(courseId),
            assignmentModel.getSubmissionsByStudentAndCourse(req.user.uid, courseId),
        ]);
        const subMap = new Map(mySubs.map((s) => [s.assignmentId, s]));
        const enriched = assignments.map((a) => ({
            ...a,
            mySubmission: subMap.get(a.id) || null,
        }));

        return res.status(200).json({ data: enriched });
    } catch (error) {
        console.error('getCourseAssignments error:', error);
        return res.status(500).json({ error: 'Failed to load assignments' });
    }
};

exports.createAssignment = async (req, res) => {
    try {
        const { courseId, title, instructions, dueDate, maxScore } = req.body;
        if (!courseId || !title || !instructions) {
            return res.status(400).json({ error: 'courseId, title, and instructions are required.' });
        }

        const course = await courseModel.getCourseById(courseId);
        if (!course) {
            return res.status(404).json({ error: 'Course not found.' });
        }

        const parsedMax = maxScore !== undefined ? Number(maxScore) : 100;
        if (!Number.isFinite(parsedMax) || parsedMax <= 0 || parsedMax > 1000) {
            return res.status(400).json({ error: 'maxScore must be between 1 and 1000.' });
        }

        const created = await assignmentModel.createAssignment({
            courseId,
            title: String(title).trim(),
            instructions: String(instructions).trim(),
            dueDate: dueDate ? String(dueDate).trim() : null,
            maxScore: parsedMax,
            createdBy: req.user.uid,
        });

        return res.status(201).json({ message: 'Assignment created successfully', data: created });
    } catch (error) {
        console.error('createAssignment error:', error);
        return res.status(500).json({ error: 'Failed to create assignment' });
    }
};

exports.deleteAssignment = async (req, res) => {
    try {
        const existing = await assignmentModel.getAssignmentById(req.params.id);
        if (!existing) {
            return res.status(404).json({ error: 'Assignment not found.' });
        }
        await assignmentModel.deleteAssignment(req.params.id);
        return res.status(200).json({ message: 'Assignment deleted.' });
    } catch (error) {
        console.error('deleteAssignment error:', error);
        return res.status(500).json({ error: 'Failed to delete assignment' });
    }
};

exports.submitAssignment = async (req, res) => {
    try {
        const assignment = await assignmentModel.getAssignmentById(req.params.id);
        if (!assignment) {
            return res.status(404).json({ error: 'Assignment not found.' });
        }

        const { allowed, profile } = await hasCourseAccess(req.user.uid, assignment.courseId);
        if (!allowed) {
            return res.status(403).json({ error: 'Enroll in this course to submit assignments.' });
        }

        const safeUrl = validateOptionalHttpUrl(req.body.submissionUrl);
        if (safeUrl === null) {
            return res.status(400).json({ error: 'Submission URL must use http:// or https://.' });
        }
        const notes = String(req.body.notes || '').trim();
        if (!safeUrl && !notes) {
            return res.status(400).json({ error: 'Provide either a project URL or written answer notes.' });
        }

        const saved = await assignmentModel.upsertSubmission({
            assignmentId: assignment.id,
            courseId: assignment.courseId,
            uid: req.user.uid,
            studentName: profile?.displayName || req.user.name || 'Student',
            submissionUrl: safeUrl,
            notes,
        });

        return res.status(200).json({ message: 'Assignment submitted successfully', data: saved });
    } catch (error) {
        console.error('submitAssignment error:', error);
        return res.status(500).json({ error: 'Failed to submit assignment' });
    }
};

exports.getAllSubmissions = async (req, res) => {
    try {
        const [submissions, assignments, courses] = await Promise.all([
            assignmentModel.getAllSubmissions(),
            assignmentModel.getAllAssignments(),
            courseModel.getAllCourses({ includeDrafts: true }),
        ]);
        const assignMap = new Map(assignments.map((a) => [a.id, a]));
        const courseMap = new Map(courses.map((c) => [c.id, c]));

        const enriched = submissions.map((s) => {
            const assign = assignMap.get(s.assignmentId);
            const course = courseMap.get(s.courseId);
            return {
                ...s,
                assignmentTitle: assign?.title || s.assignmentId,
                maxScore: assign?.maxScore || 100,
                courseTitle: course?.title || s.courseId,
            };
        });

        return res.status(200).json({ data: enriched, assignments });
    } catch (error) {
        console.error('getAllSubmissions error:', error);
        return res.status(500).json({ error: 'Failed to load assignment submissions' });
    }
};

exports.gradeSubmission = async (req, res) => {
    try {
        const existing = await assignmentModel.getSubmissionById(req.params.submissionId);
        if (!existing) {
            return res.status(404).json({ error: 'Submission not found.' });
        }

        const assignment = await assignmentModel.getAssignmentById(existing.assignmentId);
        const maxScore = Number(assignment?.maxScore || 100);
        const numericScore = Number(req.body.score);
        if (!Number.isFinite(numericScore) || numericScore < 0 || numericScore > maxScore) {
            return res.status(400).json({ error: `Score must be between 0 and ${maxScore}.` });
        }

        const updated = await assignmentModel.gradeSubmission(existing.id, {
            score: numericScore,
            feedback: req.body.feedback || '',
            gradedBy: req.user.uid,
        });

        return res.status(200).json({ message: 'Submission graded successfully', data: updated });
    } catch (error) {
        console.error('gradeSubmission error:', error);
        return res.status(500).json({ error: 'Failed to grade submission' });
    }
};
