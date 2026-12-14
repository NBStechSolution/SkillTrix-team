/**
 * Reusable skeleton placeholder builders replacing bare loading strings.
 */

export function renderCourseSkeletons(container, count = 3) {
    if (!container) return;
    container.innerHTML = "";
    for (let i = 0; i < count; i += 1) {
        const card = document.createElement("div");
        card.className = "skeleton-card";
        card.setAttribute("aria-hidden", "true");
        card.innerHTML = `
            <div class="skeleton skeleton-thumb"></div>
            <div class="skeleton-body">
                <div class="skeleton skeleton-line short"></div>
                <div class="skeleton skeleton-title"></div>
                <div class="skeleton skeleton-line"></div>
                <div class="skeleton skeleton-line short"></div>
            </div>
        `;
        container.appendChild(card);
    }
}
