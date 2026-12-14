const fs = require('fs');
const certificateModel = require('../../database/certificates/certificateModel');
const studentModel = require('../../database/students/studentProfile');
const courseModel = require('../../database/courses/courseModel');
const resultModel = require('../../database/quizzes/resultModel');
const generateCertificateID = require('../../utils/generateCertificateID');
const generateCertificatePDF = require('../services/certificateGenerator');
const generateQRCode = require('../services/qrGenerator');

exports.requestCertificate = async (req, res) => {
    try {
        const { courseId } = req.body;
        const uid = req.user.uid;

        if (!courseId) {
            return res.status(400).json({ error: 'courseId is required.' });
        }

        const student = await studentModel.getStudentProfile(uid);
        if (!student) {
            return res.status(404).json({ error: 'Student profile not found.' });
        }
        const enrolled = Array.isArray(student.enrolledCourses) && student.enrolledCourses.includes(courseId);
        if (!enrolled && student.role !== 'admin' && student.role !== 'superadmin') {
            return res.status(403).json({ error: 'You must be enrolled in this course.' });
        }

        const existingCert = await certificateModel.findCertificateByUserAndCourse(uid, courseId);
        if (existingCert) {
            return res.status(200).json({
                message: `Certificate already ${existingCert.status}`,
                certificateId: existingCert.certificateId,
                data: existingCert,
            });
        }

        const quizResult = await resultModel.getLatestQuizResult(uid, courseId);
        if (!quizResult || !quizResult.passed) {
            return res.status(400).json({ error: 'You must pass the final quiz (>= 40%) before requesting a certificate.' });
        }

        const course = await courseModel.getCourseById(courseId);
        const certId = generateCertificateID();

        const created = await certificateModel.createCertificateRecord(certId, {
            certificateId: certId,
            uid,
            studentId: student.studentId || 'STU-00001',
            studentName: student.displayName || 'Student',
            courseId,
            courseName: course?.title || quizResult.courseTitle || 'SkillTrix Course',
            instructor: course?.instructor || 'SkillTrix Faculty',
            score: Number(quizResult.score),
            rank: quizResult.rank,
            status: 'pending_approval',
        });

        return res.status(201).json({
            message: 'Certificate requested successfully',
            certificateId: certId,
            data: created,
        });
    } catch (error) {
        console.error('Cert Request Error:', error);
        const isProd = (process.env.NODE_ENV || 'development').toLowerCase() === 'production';
        return res.status(500).json({ error: 'Failed to request certificate', ...(isProd ? {} : { details: error.message }) });
    }
};

exports.unlockCertificate = async (req, res) => {
    try {
        const { certificateId } = req.params;
        const certData = await certificateModel.getCertificate(certificateId);
        if (!certData) {
            return res.status(404).json({ error: 'Certificate not found' });
        }

        const userDoc = await studentModel.getStudentProfile(certData.uid);
        const courseDoc = await courseModel.getCourseById(certData.courseId);

        const studentName = userDoc?.displayName || certData.studentName || 'Student';
        const studentId = userDoc?.studentId || certData.studentId || 'STU-00001';
        const courseName = courseDoc?.title || certData.courseName || 'Course';
        const instructor = courseDoc?.instructor || certData.instructor || 'Lead Instructor';
        const completionDate = new Date().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

        const frontendOrigin = process.env.FRONTEND_URL || `${req.protocol}://${req.get('host')}`;

        const pdfResult = await generateCertificatePDF({
            studentName,
            courseName,
            score: certData.score,
            rank: certData.rank,
            studentId,
            certificateId,
            completionDate,
        }, { frontendBaseUrl: frontendOrigin });

        const updated = await certificateModel.updateCertificate(certificateId, {
            studentName,
            studentId,
            courseName,
            instructor,
            completionDate,
            status: 'unlocked',
            verificationUrl: pdfResult.verificationUrl,
            pdfUrl: `/certificates/${certificateId}.pdf`,
            storagePath: pdfResult.storagePath || null,
            unlockedAt: new Date().toISOString(),
        });

        await studentModel.addCertificateToStudent(certData.uid, certificateId);

        return res.status(200).json({
            message: 'Certificate unlocked and generated successfully',
            data: updated,
        });
    } catch (error) {
        console.error('Unlock error:', error);
        const isProd = (process.env.NODE_ENV || 'development').toLowerCase() === 'production';
        return res.status(500).json({ error: 'Failed to unlock certificate', ...(isProd ? {} : { details: error.message }) });
    }
};

exports.getMyCertificates = async (req, res) => {
    try {
        const certs = await certificateModel.getCertificatesByStudent(req.user.uid);
        const frontendOrigin = process.env.FRONTEND_URL || `${req.protocol}://${req.get('host')}`;

        const enriched = await Promise.all(certs.map(async (c) => {
            const verificationUrl = c.verificationUrl || generateCertificatePDF.buildVerificationUrl(c.certificateId, frontendOrigin);
            const qrCodeDataUrl = c.status === 'unlocked' ? await generateQRCode(verificationUrl) : null;
            return { ...c, verificationUrl, qrCodeDataUrl };
        }));

        return res.status(200).json({ data: enriched });
    } catch (error) {
        console.error('getMyCertificates error:', error);
        return res.status(500).json({ error: 'Failed to load certificates' });
    }
};

exports.getAllCertificates = async (req, res) => {
    try {
        const certs = await certificateModel.getAllCertificates(req.query.status || null);
        return res.status(200).json({ data: certs });
    } catch (error) {
        console.error('getAllCertificates error:', error);
        return res.status(500).json({ error: 'Failed to list certificates' });
    }
};

exports.downloadCertificate = async (req, res) => {
    try {
        const { certificateId } = req.params;
        const cert = await certificateModel.getCertificate(certificateId);
        if (!cert) {
            return res.status(404).json({ error: 'Certificate not found.' });
        }

        const requester = await studentModel.getStudentProfile(req.user.uid);
        const isAdmin = requester && (requester.role === 'admin' || requester.role === 'superadmin');
        if (cert.uid !== req.user.uid && !isAdmin) {
            return res.status(403).json({ error: 'Access denied.' });
        }
        if (cert.status !== 'unlocked') {
            return res.status(400).json({ error: 'Certificate is pending admin approval.' });
        }

        const filePath = generateCertificatePDF.getCertificateOutputPath(certificateId);
        if (!fs.existsSync(filePath)) {
            const frontendOrigin = process.env.FRONTEND_URL || `${req.protocol}://${req.get('host')}`;
            await generateCertificatePDF({
                studentName: cert.studentName,
                courseName: cert.courseName,
                score: cert.score,
                rank: cert.rank,
                studentId: cert.studentId,
                certificateId: cert.certificateId,
                completionDate: cert.completionDate || new Date().toLocaleDateString('en-US'),
            }, { frontendBaseUrl: frontendOrigin });
        }

        return res.download(filePath, `${certificateId}.pdf`);
    } catch (error) {
        console.error('downloadCertificate error:', error);
        return res.status(500).json({ error: 'Failed to download certificate' });
    }
};

exports.verifyCertificate = async (req, res) => {
    try {
        const { certificateId } = req.params;
        const cert = await certificateModel.getCertificate(certificateId);

        if (!cert || cert.status !== 'unlocked') {
            return res.status(404).json({ verified: false, error: 'Certificate Invalid or Not Found' });
        }

        return res.status(200).json({
            verified: true,
            data: {
                certificateId: cert.certificateId,
                studentName: cert.studentName,
                studentId: cert.studentId,
                courseName: cert.courseName,
                score: cert.score,
                rank: cert.rank,
                completionDate: cert.completionDate || cert.unlockedAt,
                status: cert.status,
            },
        });
    } catch (error) {
        console.error('verifyCertificate error:', error);
        return res.status(500).json({ error: 'Verification error' });
    }
};
