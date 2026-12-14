const studentModel = require('../../database/students/studentProfile');
const courseModel = require('../../database/courses/courseModel');
const paymentModel = require('../../database/payments/paymentModel');
const certificateModel = require('../../database/certificates/certificateModel');
const { getDb, serverTimestamp } = require('../config/firebase');

exports.getAdminStats = async (req, res) => {
    try {
        const [students, courses, payments, certificates] = await Promise.all([
            studentModel.getAllStudents(),
            courseModel.getAllCourses({ includeDrafts: true }),
            paymentModel.getAllPayments(),
            certificateModel.getAllCertificates(),
        ]);

        const totalRevenue = payments
            .filter((p) => p.status === 'success' || p.status === 'captured' || p.status === 'paid')
            .reduce((sum, p) => sum + Number(p.amount || 0), 0);

        const activeStudents = students.filter((s) => s.role !== 'admin' && s.role !== 'superadmin').length;
        const unlockedCerts = certificates.filter((c) => c.status === 'unlocked');
        const pendingApprovals = certificates.filter((c) => c.status === 'pending_approval');

        return res.status(200).json({
            data: {
                totalRevenue,
                activeStudents,
                certificatesIssued: unlockedCerts.length,
                totalCourses: courses.length,
                pendingApprovals,
            },
        });
    } catch (error) {
        console.error('getAdminStats error:', error);
        return res.status(500).json({ error: 'Failed to compute admin stats' });
    }
};

exports.createAnnouncement = async (req, res) => {
    try {
        const db = getDb();
        if (!db) return res.status(503).json({ error: 'Database not initialized' });

        const { title, message } = req.body;
        if (!title || !message) {
            return res.status(400).json({ error: 'title and message are required.' });
        }

        const payload = {
            title: String(title).trim(),
            message: String(message).trim(),
            createdBy: req.user.uid,
            timestamp: serverTimestamp(),
        };
        const docRef = await db.collection('announcements').add(payload);

        return res.status(201).json({ message: 'Announcement posted', id: docRef.id, data: payload });
    } catch (error) {
        console.error('createAnnouncement error:', error);
        return res.status(500).json({ error: 'Failed to create announcement' });
    }
};

exports.getSupportContacts = async (req, res) => {
    try {
        const db = getDb();
        if (!db) return res.status(503).json({ error: 'Database not initialized' });
        const snap = await db.collection('contacts').get();
        const items = snap.docs.map((doc) => {
            const d = doc.data() || {};
            return { id: doc.id, ...d, status: d.status || 'open' };
        });
        return res.status(200).json({ data: items });
    } catch (error) {
        console.error('getSupportContacts error:', error);
        return res.status(500).json({ error: 'Failed to load support inquiries' });
    }
};

exports.updateContactStatus = async (req, res) => {
    try {
        const db = getDb();
        if (!db) return res.status(503).json({ error: 'Database not initialized' });
        const nextStatus = req.body?.status === 'resolved' ? 'resolved' : 'open';
        const ref = db.collection('contacts').doc(req.params.id);
        const doc = await ref.get();
        if (!doc.exists) {
            return res.status(404).json({ error: 'Support inquiry not found.' });
        }
        await ref.set({ status: nextStatus, updatedAt: serverTimestamp() }, { merge: true });
        return res.status(200).json({ message: 'Inquiry status updated', data: { id: doc.id, status: nextStatus } });
    } catch (error) {
        console.error('updateContactStatus error:', error);
        return res.status(500).json({ error: 'Failed to update inquiry status' });
    }
};

exports.getNewsletterSubscribers = async (req, res) => {
    try {
        const db = getDb();
        if (!db) return res.status(503).json({ error: 'Database not initialized' });
        const snap = await db.collection('newsletter').get();
        const items = snap.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        return res.status(200).json({ data: items });
    } catch (error) {
        console.error('getNewsletterSubscribers error:', error);
        return res.status(500).json({ error: 'Failed to load newsletter subscribers' });
    }
};
