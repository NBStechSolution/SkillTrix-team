/**
 * Allocate ranks based on score:
 * 0-39   → Fail
 * 40-59  → Bronze
 * 60-79  → Silver
 * 80-94  → Gold
 * 95-100 → Platinum
 */
const calculateRank = (score) => {
    if (score < 40) return { rank: "Fail", badge: "none" };
    if (score < 60) return { rank: "Bronze", badge: "bronze-badge.png" };
    if (score < 80) return { rank: "Silver", badge: "silver-badge.png" };
    if (score < 95) return { rank: "Gold", badge: "gold-badge.png" };
    return { rank: "Platinum", badge: "platinum-badge.png" };
};

module.exports = calculateRank;
