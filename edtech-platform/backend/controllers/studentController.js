const studentModel = require('../../database/students/studentProfile');
const courseModel = require('../../database/courses/courseModel');
const modulesModel = require('../../database/courses/modulesModel');
const resultModel = require('../../database/quizzes/resultModel');
const certificateModel = require('../../database/certificates/certificateModel');
const { ensureStarterCatalog } = require('../config/seedData');

exports.getStudentDashboard = async (req, res) => {
    try {
        await ensureStarterCatalog();
        const uid = req.user.uid;
        const profile = await studentModel.getStudentProfile(uid);
        if (!profile) {
            return res.status(404).json({ error: 'Student profile not found.' });
        }

        const enrolledIds = Array.isArray(profile.enrolledCourses) ? profile.enrolledCourses : [];
        const allCourses = await courseModel.getAllCourses({ includeDrafts: true });
        const progressList = await modulesModel.getAllProgressByStudent(uid);
        const progressMap = new Map(progressList.map((p) => [p.courseId, p]));

        const enrolledCourses = enrolledIds
            .map((id) => {
                const course = allCourses.find((c) => c.id === id);
                if (!course) return null;
                const progress = progressMap.get(id) || { completedLessons: [], progressPercent: 0 };
                const completedLessonsCount = Array.isArray(progress.completedLessons) ? progress.completedLessons.length : 0;
                const totalLessons = Array.isArray(course.modules)
                    ? course.modules.reduce((sum, m) => sum + (Array.isArray(m?.lessons) ? m.lessons.length : 0), 0)
                    : 0;
                const computedPct = totalLessons > 0
                    ? Math.min(100, Math.round((completedLessonsCount / totalLessons) * 100))
                    : Number(progress.progressPercent || 0);
                return {
                    ...course,
                    progressPercent: computedPct,
                    completedLessonsCount,
                };
            })
            .filter(Boolean);

        const certificates = await certificateModel.getCertificatesByStudent(uid);
        const unlockedCerts = certificates.filter((c) => c.status === 'unlocked');
        const quizResults = await resultModel.getQuizResultsByStudent(uid);

        const bestScores = new Map();
        for (const r of quizResults) {
            const prev = bestScores.get(r.courseId);
            if (!prev || Number(r.score) > Number(prev.score)) {
                bestScores.set(r.courseId, r);
            }
        }
        const scores = Array.from(bestScores.values()).map((r) => Number(r.score || 0));
        const averageScore = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : (profile.averageScore || 0);

        return res.status(200).json({
            data: {
                profile,
                stats: {
                    enrolledCount: enrolledCourses.length,
                    certificatesCount: unlockedCerts.length,
                    pendingCertificatesCount: certificates.length - unlockedCerts.length,
                    averageScore,
                    rank: profile.rank || 'Pending',
                },
                enrolledCourses,
                certificates,
            },
        });
    } catch (error) {
        console.error('getStudentDashboard error:', error);
        return res.status(500).json({ error: 'Failed to load dashboard data' });
    }
};

exports.getMessagingContacts = async (req, res) => {
    try {
        const uid = req.user.uid;
        const students = await studentModel.getAllStudents();
        const contacts = students
            .filter((s) => s.uid && s.uid !== uid)
            .map((s) => ({
                uid: s.uid,
                name: s.displayName || 'Student',
                role: s.role === 'admin' || s.role === 'superadmin' ? 'Instructor' : 'Student',
            }));

        return res.status(200).json({ data: contacts });
    } catch (error) {
        console.error('getMessagingContacts error:', error);
        return res.status(500).json({ error: 'Failed to load contacts' });
    }
};

exports.getAllStudentsAdmin = async (req, res) => {
    try {
        const students = await studentModel.getAllStudents();
        const q = String(req.query.search || '').trim().toLowerCase();
        const filtered = q
            ? students.filter((s) =>
                String(s.displayName || '').toLowerCase().includes(q) ||
                String(s.email || '').toLowerCase().includes(q) ||
                String(s.studentId || '').toLowerCase().includes(q)
            )
            : students;

        return res.status(200).json({ data: filtered });
    } catch (error) {
        console.error('getAllStudentsAdmin error:', error);
        return res.status(500).json({ error: 'Failed to fetch students' });
    }
};
