const QRCode = require('qrcode');

/**
 * Generates a base64 encoded QR Code string
 * @param {string} data - URL or string to encode
 * @returns {Promise<string>} - Base64 Image URL
 */
async function generateQRCode(data) {
    try {
        const qrCodeDataUrl = await QRCode.toDataURL(data, {
            errorCorrectionLevel: 'H',
            margin: 1,
            color: {
                dark: '#0f172a',  // Dark slate
                light: '#ffffff'
            }
        });
        return qrCodeDataUrl;
    } catch (err) {
        console.error('QR Generator Error:', err);
        throw err;
    }
}

module.exports = generateQRCode;
