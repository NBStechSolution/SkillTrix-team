/**
 * Generates a unique Certificate ID
 * Format: CERT-YYYY-UUID
 */
const crypto = require('crypto');

function generateCertificateID() {
    const year = new Date().getFullYear();
    const uniqueHash = crypto.randomBytes(3).toString('hex').toUpperCase();
    return `CERT-${year}-${uniqueHash}`;
}

module.exports = generateCertificateID;
