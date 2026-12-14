const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');
const generateQRCode = require('./qrGenerator');
const { getStorage } = require('../config/firebase');

const GENERATED_DIR = path.join(__dirname, '../../certificates/generated');
const TEMPLATE_PATH = path.join(__dirname, '../../certificates/templates/certificate-template.png');

function getCertificateOutputPath(certificateId) {
    return path.join(GENERATED_DIR, `${certificateId}.pdf`);
}

function buildVerificationUrl(certificateId, baseUrl) {
    const cleanBase = (baseUrl || process.env.FRONTEND_URL || 'http://localhost:5000/frontend/public').replace(/\/+$/, '');
    const prefix = cleanBase.endsWith('/frontend/public') || cleanBase.includes('vercel.app')
        ? cleanBase
        : `${cleanBase}/frontend/public`;
    return `${prefix}/verify-certificate.html?id=${encodeURIComponent(certificateId)}`;
}

/**
 * Generates a PDF Certificate with embedded QR code and student details.
 */
async function generateCertificatePDF(certData, { frontendBaseUrl } = {}) {
    const { studentName, courseName, score, rank, studentId, certificateId, completionDate } = certData;

    fs.mkdirSync(GENERATED_DIR, { recursive: true });
    const outputPath = getCertificateOutputPath(certificateId);
    const verificationUrl = buildVerificationUrl(certificateId, frontendBaseUrl);
    const qrCodeDataUrl = await generateQRCode(verificationUrl);
    const qrBuffer = Buffer.from(qrCodeDataUrl.split(',')[1], 'base64');

    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({ layout: 'landscape', size: 'A4' });
            const stream = fs.createWriteStream(outputPath);

            stream.on('finish', async () => {
                let storagePath = null;
                try {
                    const storage = getStorage();
                    if (storage && typeof storage.bucket === 'function') {
                        const bucket = storage.bucket();
                        if (bucket && typeof bucket.upload === 'function') {
                            const destination = `certificates/${certificateId}.pdf`;
                            await bucket.upload(outputPath, {
                                destination,
                                metadata: { contentType: 'application/pdf' },
                            });
                            storagePath = destination;
                        }
                    }
                } catch (uploadErr) {
                    console.warn('Certificate cloud storage upload skipped:', uploadErr.message);
                }
                resolve({ outputPath, verificationUrl, qrCodeDataUrl, storagePath });
            });
            stream.on('error', reject);
            doc.on('error', reject);

            doc.pipe(stream);

            if (fs.existsSync(TEMPLATE_PATH)) {
                doc.image(TEMPLATE_PATH, 0, 0, { width: 841.89, height: 595.28 });
            } else {
                doc.rect(0, 0, 841.89, 595.28).fill('#FFFFFF');
                doc.lineWidth(8).rect(20, 20, 801.89, 555.28).stroke('#4F46E5');
                doc.lineWidth(1.5).rect(32, 32, 777.89, 531.28).stroke('#CBD5E1');
            }

            doc.font('Helvetica-Bold').fontSize(36).fillColor('#4F46E5')
                .text('SKILLTRIX', 0, 70, { align: 'center' });

            doc.font('Helvetica-Bold').fontSize(32).fillColor('#0F172A')
                .text('Certificate of Completion', 0, 125, { align: 'center' });

            doc.font('Helvetica').fontSize(18).fillColor('#475569')
                .text('This is to proudly certify that', 0, 190, { align: 'center' });

            doc.font('Helvetica-BoldOblique').fontSize(34).fillColor('#4F46E5')
                .text(studentName || 'Student', 0, 230, { align: 'center' });

            doc.font('Helvetica').fontSize(18).fillColor('#475569')
                .text('has successfully completed the course', 0, 290, { align: 'center' });

            doc.font('Helvetica-Bold').fontSize(24).fillColor('#0F172A')
                .text(courseName || 'Course', 60, 325, { align: 'center', width: 721.89 });

            doc.font('Helvetica').fontSize(15).fillColor('#475569')
                .text(`Grade: ${score}% (${rank} Rank)`, 0, 385, { align: 'center' });

            doc.fontSize(12).fillColor('#64748B')
                .text(`Student ID: ${studentId || 'STU-00001'}`, 55, 480)
                .text(`Certificate ID: ${certificateId}`, 55, 500)
                .text(`Completed: ${completionDate}`, 55, 520);

            doc.image(qrBuffer, 685, 435, { fit: [100, 100] });
            doc.fontSize(8).fillColor('#94A3B8').text('Scan to Verify', 685, 540, { width: 100, align: 'center' });

            doc.end();
        } catch (error) {
            reject(error);
        }
    });
}

module.exports = generateCertificatePDF;
module.exports.getCertificateOutputPath = getCertificateOutputPath;
module.exports.buildVerificationUrl = buildVerificationUrl;
