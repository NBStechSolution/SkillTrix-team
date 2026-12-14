const calculateRankDetails = require('../../utils/calculateRank');

/**
 * Calculates rank string based on quiz score.
 * 0-39: Fail, 40-59: Bronze, 60-79: Silver, 80-94: Gold, 95-100: Platinum
 */
function calculateRank(score) {
    return calculateRankDetails(Number(score || 0)).rank;
}

calculateRank.details = calculateRankDetails;

module.exports = calculateRank;
