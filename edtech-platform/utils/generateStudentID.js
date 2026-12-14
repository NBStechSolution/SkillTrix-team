/**
 * Generates a unique Student ID
 * Format: STU-XXXXX
 */
function generateStudentID(count) {
    const paddedCount = String(count + 1).padStart(5, '0');
    return `STU-${paddedCount}`;
}

module.exports = generateStudentID;
