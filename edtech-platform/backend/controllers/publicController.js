const { getDb, serverTimestamp } = require('../config/firebase');
const courseModel = require('../../database/courses/courseModel');
const studentModel = require('../../database/students/studentProfile');
const certificateModel = require('../../database/certificates/certificateModel');

const { ensureStarterCatalog } = require('../config/seedData');

exports.getPlatformStats = async (req, res) => {
    try {
        await ensureStarterCatalog();
        const [courses, students, certs] = await Promise.all([
            courseModel.getAllCourses(),
            studentModel.getAllStudents(),
            certificateModel.getAllCertificates('unlocked'),
        ]);
        const rated = courses.filter((c) => Number(c.rating || 0) > 0 && Number(c.reviewsCnt || 0) > 0);
        const avgRating = rated.length > 0
            ? Number((rated.reduce((s, c) => s + Number(c.rating), 0) / rated.length).toFixed(1))
            : null;

        return res.status(200).json({
            data: {
                coursesCount: courses.length,
                studentsCount: students.length,
                certificatesCount: certs.length,
                avgRating,
            },
        });
    } catch (error) {
        return res.status(500).json({ error: 'Failed to fetch platform stats' });
    }
};

exports.submitContact = async (req, res) => {
    try {
        const { name, email, message } = req.body;
        if (!name || !email || !message) {
            return res.status(400).json({ error: 'Name, email, and message are required.' });
        }

        const db = getDb();
        if (!db) return res.status(503).json({ error: 'Database not initialized' });

        await db.collection('contacts').add({
            name: String(name).trim(),
            email: String(email).trim(),
            message: String(message).trim(),
            createdAt: serverTimestamp(),
        });

        return res.status(201).json({ message: 'Thank you! Your message has been received.' });
    } catch (error) {
        console.error('submitContact error:', error);
        return res.status(500).json({ error: 'Failed to submit contact form' });
    }
};

exports.subscribeNewsletter = async (req, res) => {
    try {
        const email = String(req.body.email || '').trim().toLowerCase();
        if (!email || !email.includes('@')) {
            return res.status(400).json({ error: 'A valid email address is required.' });
        }

        const db = getDb();
        if (!db) return res.status(503).json({ error: 'Database not initialized' });

        await db.collection('newsletter').doc(email).set({
            email,
            subscribedAt: serverTimestamp(),
        }, { merge: true });

        return res.status(201).json({ message: 'Subscribed to SkillTrix course updates!' });
    } catch (error) {
        console.error('subscribeNewsletter error:', error);
        return res.status(500).json({ error: 'Failed to subscribe' });
    }
};

exports.askAiTutor = async (req, res) => {
    try {
        const question = String(req.body.question || '').trim();
        if (!question) {
            return res.status(400).json({ error: 'Question is required.' });
        }

        const apiKey = process.env.GEMINI_API_KEY;
        if (apiKey && !apiKey.includes('your_')) {
            const resp = await fetch(
                `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
                {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        contents: [{
                            parts: [{
                                text: `You are SkillTrix AI Study Tutor, helping a student with software engineering, data science, or UI/UX learning. Keep your answer concise, practical, and clear.\n\nStudent question: ${question}`,
                            }],
                        }],
                    }),
                }
            );
            if (resp.ok) {
                const payload = await resp.json();
                const reply = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
                if (reply) {
                    return res.status(200).json({ data: { reply, source: 'gemini' } });
                }
            }
        }

        return res.status(200).json({
            data: {
                source: 'guided',
                reply: 'AI Tutor live model key (GEMINI_API_KEY) is not configured on the server yet. Meanwhile, review the current module notes, mark completed lessons in your Course Player, and take the Final Quiz (40%+ passes) to qualify for a verifiable QR certificate!',
            },
        });
    } catch (error) {
        console.error('askAiTutor error:', error);
        return res.status(500).json({ error: 'AI Tutor unavailable right now.' });
    }
};
