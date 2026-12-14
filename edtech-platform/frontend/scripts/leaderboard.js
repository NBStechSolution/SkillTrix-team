import { apiRequest, escapeHtml } from "./api.js";
import { getRankMedalSvg } from "../components/icons.js";

export async function loadLeaderboard(containerId = "leaderboard-container") {
    const container = document.getElementById(containerId);
    if (!container) return;

    try {
        const res = await apiRequest("/api/leaderboard", { auth: false });
        const entries = res.data || [];
        renderLeaderboardRows(container, entries);
    } catch (error) {
        console.error("Leaderboard API error:", error);
        container.innerHTML = '<div class="stx-empty-state" style="color:var(--danger);">Could not load leaderboard right now.</div>';
    }
}

export function renderLeaderboardRows(container, entries) {
    if (!entries || entries.length === 0) {
        container.innerHTML = '<div class="stx-empty-state">Leaderboard is empty. Complete a course quiz to earn your rank!</div>';
        return;
    }

    container.innerHTML = "";
    entries.forEach((student, idx) => {
        const rank = idx + 1;
        const medalHtml = getRankMedalSvg(rank);
        let rowAccent = "background-color: var(--card-bg);";
        if (rank === 1) {
            rowAccent = "background: linear-gradient(90deg, rgba(245, 158, 11, 0.12), var(--card-bg)); border-left: 4px solid #F59E0B;";
        } else if (rank === 2) {
            rowAccent = "background: linear-gradient(90deg, rgba(148, 163, 184, 0.14), var(--card-bg)); border-left: 4px solid #94A3B8;";
        } else if (rank === 3) {
            rowAccent = "background: linear-gradient(90deg, rgba(180, 83, 9, 0.12), var(--card-bg)); border-left: 4px solid #B45309;";
        }

        const name = student.name || "Student";
        const isOnline = window.isUserOnline && window.isUserOnline(student.uid || name);

        const row = document.createElement("div");
        row.style.cssText = `border: 1px solid var(--border-color); ${rowAccent} display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; padding: 1.15rem 1.35rem; border-radius: var(--radius-lg); margin-bottom: 0.85rem; box-shadow: var(--shadow-xs);`;
        row.innerHTML = `
            <div style="display: flex; align-items: center; gap: 1rem; min-width: 0;">
                ${medalHtml}
                <div style="width: 44px; height: 44px; border-radius: 50%; background: var(--brand-gradient); color: white; display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 1rem; position: relative; flex-shrink: 0;">
                    ${escapeHtml(name.substring(0, 2).toUpperCase())}
                    <span class="online-dot" data-uid="${escapeHtml(student.uid || name)}" style="display: ${isOnline ? "block" : "none"}; position: absolute; bottom: -2px; right: -2px; width: 13px; height: 13px; background: #10B981; border: 2px solid var(--card-bg); border-radius: 50%;"></span>
                </div>
                <div style="min-width: 0;">
                    <h3 style="font-size: 1.05rem; margin-bottom: 0.15rem;" class="student-name-val">${escapeHtml(name)}</h3>
                    <p style="color: var(--text-muted); font-size: 0.84rem;" class="tnum">${Number(student.coursesCompleted || 0)} Courses • <span class="stx-pill stx-pill-brand">${escapeHtml(student.rank || "Bronze")}</span></p>
                </div>
            </div>
            <div style="text-align: right;">
                <span class="tnum" style="font-size: 1.4rem; font-weight: 800; color: var(--primary-ink);">${Number(student.score || 0).toLocaleString("en-IN")}</span>
                <p style="color: var(--text-muted); font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.04em;">Points</p>
            </div>
        `;
        container.appendChild(row);
    });
}
