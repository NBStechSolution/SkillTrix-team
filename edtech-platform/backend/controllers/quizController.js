const quizModel = require('../../database/quizzes/quizModel');
const resultModel = require('../../database/quizzes/resultModel');
const studentModel = require('../../database/students/studentProfile');
const courseModel = require('../../database/courses/courseModel');
const calculateRank = require('../services/rankCalculator');
const { ensureStarterCatalog } = require('../config/seedData');

function buildQuestionReview(questions, answers) {
    if (!Array.isArray(questions) || questions.length === 0) return [];
    return questions.map((q, idx) => {
        const chosenRaw = Array.isArray(answers)
            ? answers[idx]
            : (answers && typeof answers === 'object' ? answers[q.id ?? idx] : undefined);
        const hasChoice = chosenRaw !== undefined && chosenRaw !== null && chosenRaw !== '';
        const parsedChoice = hasChoice ? Number(chosenRaw) : null;
        const selectedIndex = Number.isInteger(parsedChoice) ? parsedChoice : null;
        const correctIndex = Number(q.correctIndex);
        return {
            id: q.id || `q_${idx + 1}`,
            question: q.question,
            options: Array.isArray(q.options) ? q.options : [],
            selectedIndex,
            correctIndex,
            isCorrect: selectedIndex !== null && selectedIndex === correctIndex,
            explanation: typeof q.explanation === 'string' ? q.explanation.trim() : '',
        };
    });
}

function gradeQuizSubmission(questions, answers) {
    if (!Array.isArray(questions) || questions.length === 0) {
        return { score: 0, correctCount: 0, totalQuestions: 0 };
    }

    let correctCount = 0;
    questions.forEach((q, idx) => {
        const chosen = Array.isArray(answers)
            ? answers[idx]
            : (answers && typeof answers === 'object' ? answers[q.id ?? idx] : undefined);
        if (chosen !== undefined && chosen !== null && Number(chosen) === Number(q.correctIndex)) {
            correctCount += 1;
        }
    });

    const score = Math.round((correctCount / questions.length) * 100);
    return { score, correctCount, totalQuestions: questions.length };
}

async function checkCourseAccess(uid, courseId) {
    const profile = await studentModel.getStudentProfile(uid);
    if (!profile) return { allowed: false, profile: null };
    if (profile.role === 'admin' || profile.role === 'superadmin') return { allowed: true, profile };
    const enrolled = Array.isArray(profile.enrolledCourses) && profile.enrolledCourses.includes(courseId);
    return { allowed: enrolled, profile };
}

exports.getQuizQuestions = async (req, res) => {
    try {
        await ensureStarterCatalog();
        const { courseId } = req.params;
        const { allowed } = await checkCourseAccess(req.user.uid, courseId);
        if (!allowed) {
            return res.status(403).json({ error: 'Enroll in this course to take the quiz.' });
        }

        const quiz = await quizModel.getQuizByCourseId(courseId);
        if (!quiz || !Array.isArray(quiz.questions) || quiz.questions.length === 0) {
            return res.status(404).json({ error: 'Quiz not configured for this course yet.' });
        }

        const sanitizedQuestions = quiz.questions.map((q, index) => ({
            id: q.id || `q_${index + 1}`,
            question: q.question,
            options: q.options || [],
        }));

        return res.status(200).json({
            data: {
                courseId,
                title: quiz.title || 'Course Quiz',
                passingScore: Number(quiz.passingScore ?? 40),
                questions: sanitizedQuestions,
            },
        });
    } catch (error) {
        console.error('getQuizQuestions error:', error);
        return res.status(500).json({ error: 'Failed to load quiz questions' });
    }
};

exports.getQuizForAdmin = async (req, res) => {
    try {
        await ensureStarterCatalog();
        const { courseId } = req.params;
        const quiz = await quizModel.getQuizByCourseId(courseId);
        if (!quiz) {
            return res.status(404).json({ error: 'Quiz not configured for this course yet.' });
        }
        return res.status(200).json({
            data: {
                courseId,
                title: quiz.title || 'Course Quiz',
                passingScore: Number(quiz.passingScore ?? 40),
                questions: Array.isArray(quiz.questions) ? quiz.questions : [],
            },
        });
    } catch (error) {
        console.error('getQuizForAdmin error:', error);
        return res.status(500).json({ error: 'Failed to load admin quiz details' });
    }
};

exports.upsertQuiz = async (req, res) => {
    try {
        const { courseId } = req.params;
        const { title, passingScore, questions } = req.body;
        if (!Array.isArray(questions) || questions.length === 0) {
            return res.status(400).json({ error: 'At least one question is required.' });
        }

        const sanitizedQuestions = [];
        for (const q of questions) {
            const idx = Number(q.correctIndex);
            if (
                !q.question ||
                !Array.isArray(q.options) ||
                q.options.length < 2 ||
                q.correctIndex === undefined ||
                !Number.isInteger(idx) ||
                idx < 0 ||
                idx >= q.options.length
            ) {
                return res.status(400).json({ error: 'Each question requires question text, >=2 options, and a valid correctIndex.' });
            }
            const cleanExp = typeof q.explanation === 'string' ? q.explanation.trim().slice(0, 500) : '';
            sanitizedQuestions.push({
                id: q.id,
                question: String(q.question).trim(),
                options: q.options.map((o) => String(o).trim()),
                correctIndex: idx,
                ...(cleanExp ? { explanation: cleanExp } : {}),
            });
        }

        const saved = await quizModel.createOrUpdateQuiz(courseId, { title, passingScore, questions: sanitizedQuestions });
        return res.status(200).json({ message: 'Quiz saved successfully', data: saved });
    } catch (error) {
        console.error('upsertQuiz error:', error);
        return res.status(500).json({ error: 'Failed to save quiz' });
    }
};

exports.submitQuiz = async (req, res) => {
    try {
        await ensureStarterCatalog();
        const { courseId, answers } = req.body;
        const uid = req.user.uid;

        if (!courseId) {
            return res.status(400).json({ error: 'courseId is required.' });
        }

        const { allowed, profile } = await checkCourseAccess(uid, courseId);
        if (!allowed) {
            return res.status(403).json({ error: 'You must be enrolled in this course to submit the quiz.' });
        }

        const quiz = await quizModel.getQuizByCourseId(courseId);
        if (!quiz || !Array.isArray(quiz.questions) || quiz.questions.length === 0) {
            return res.status(404).json({ error: 'Quiz not found for this course.' });
        }

        const passingScore = Number(quiz.passingScore ?? 40);
        const { score, correctCount, totalQuestions } = gradeQuizSubmission(quiz.questions, answers);
        const questionReview = buildQuestionReview(quiz.questions, answers);
        const rank = calculateRank(score);
        const passed = score >= passingScore;
        const course = await courseModel.getCourseById(courseId);

        const savedResult = await resultModel.saveQuizResult({
            uid,
            courseId,
            courseTitle: course?.title || quiz.title || courseId,
            score,
            rank,
            passed,
            correctCount,
            totalQuestions,
            passingScore,
        });

        // Update student summary and leaderboard from all student results
        const allResults = await resultModel.getQuizResultsByStudent(uid);
        const bestByCourse = new Map();
        for (const r of allResults) {
            const prev = bestByCourse.get(r.courseId);
            if (!prev || Number(r.score) > Number(prev.score)) {
                bestByCourse.set(r.courseId, r);
            }
        }

        const bestScores = Array.from(bestByCourse.values());
        const totalPoints = bestScores.reduce((sum, r) => sum + Number(r.score || 0), 0);
        const coursesCompleted = bestScores.filter((r) => Number(r.score || 0) >= Number(r.passingScore ?? 40)).length;
        const averageScore = bestScores.length > 0 ? Math.round(totalPoints / bestScores.length) : score;
        const overallRank = calculateRank(averageScore);

        await studentModel.updateStudentProfile(uid, {
            averageScore,
            rank: overallRank,
        });

        await resultModel.updateLeaderboardEntry(uid, {
            uid,
            name: profile?.displayName || req.user.name || 'Student',
            score: totalPoints,
            averageScore,
            rank: overallRank,
            coursesCompleted,
        });

        return res.status(200).json({
            message: 'Quiz submitted successfully',
            data: {
                id: savedResult.id,
                courseId,
                courseTitle: savedResult.courseTitle,
                score,
                rank,
                passed,
                correctCount,
                totalQuestions,
                passingScore,
                questionReview,
            },
        });
    } catch (error) {
        console.error('Quiz submission error:', error);
        const isProd = (process.env.NODE_ENV || 'development').toLowerCase() === 'production';
        return res.status(500).json({ error: 'Failed to submit quiz', ...(isProd ? {} : { details: error.message }) });
    }
};

exports.getQuizResult = async (req, res) => {
    try {
        const { courseId } = req.params;
        const uid = req.user.uid;
        const result = await resultModel.getLatestQuizResult(uid, courseId);

        if (!result) {
            return res.status(404).json({ error: 'No quiz results found' });
        }

        return res.status(200).json({ data: result });
    } catch (error) {
        console.error('getQuizResult error:', error);
        return res.status(500).json({ error: 'Failed to fetch quiz results' });
    }
};

function toPublicLeaderboardEntry(entry) {
    return {
        id: entry.id || entry.uid,
        uid: entry.uid || entry.id,
        name: entry.name || 'Student',
        score: Number(entry.score || 0),
        averageScore: Number(entry.averageScore || 0),
        rank: entry.rank || 'Bronze',
        coursesCompleted: Number(entry.coursesCompleted || 0),
        updatedAt: entry.updatedAt || null,
    };
}

exports.getLeaderboard = async (req, res) => {
    try {
        const limit = Math.min(100, Math.max(1, Number(req.query.limit || 20)));
        const entries = await resultModel.getTopLeaderboard(limit);
        return res.status(200).json({ data: entries.map(toPublicLeaderboardEntry) });
    } catch (error) {
        console.error('getLeaderboard error:', error);
        return res.status(500).json({ error: 'Failed to fetch leaderboard' });
    }
};

exports.gradeQuizSubmission = gradeQuizSubmission;
exports.buildQuestionReview = buildQuestionReview;
