import { escapeHtml } from "../scripts/api.js";

export function renderReviewCard(review) {
    const starsCount = Math.max(1, Math.min(5, Number(review.rating || 5)));
    const stars = "★".repeat(starsCount) + "☆".repeat(5 - starsCount);
    const author = review.studentName || "Student";
    const card = document.createElement("div");
    card.style.cssText = "padding: 1.25rem; border-radius: var(--radius-md); border: 1px solid var(--border-color); background: var(--card-bg); box-shadow: var(--shadow-xs); margin-bottom: 0.85rem;";
    card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.55rem;">
            <div style="display:flex; align-items:center; gap:0.6rem;">
                <span style="width:28px; height:28px; border-radius:999px; background:var(--brand-gradient); color:#fff; font-size:0.75rem; font-weight:700; display:inline-flex; align-items:center; justify-content:center;">${escapeHtml(author.charAt(0).toUpperCase())}</span>
                <strong>${escapeHtml(author)}</strong>
            </div>
            <span class="tnum" style="color:#F59E0B; letter-spacing:1px; font-size:0.95rem;" aria-label="${starsCount} out of 5 stars">${stars}</span>
        </div>
        <p style="color:var(--text-muted); font-size:0.93rem; line-height:1.55;">${escapeHtml(review.comment)}</p>
    `;
    return card;
}
