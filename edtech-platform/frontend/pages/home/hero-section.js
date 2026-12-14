import { apiRequest } from "../../scripts/api.js";

export async function initHeroSection() {
    const coursesEl = document.getElementById("hero-stat-courses");
    const studentsEl = document.getElementById("hero-stat-students");
    const ratingEl = document.getElementById("hero-stat-rating");
    const showcaseTitleEl = document.getElementById("hero-showcase-title");
    const showcaseDescEl = document.getElementById("hero-showcase-desc");

    try {
        const [statsRes, coursesRes] = await Promise.all([
            apiRequest("/api/public/stats", { auth: false }),
            apiRequest("/api/courses", { auth: false }).catch(() => ({ data: [] })),
        ]);

        const stats = statsRes.data;
        if (stats) {
            if (coursesEl) coursesEl.textContent = stats.coursesCount > 0 ? String(stats.coursesCount) : "0";
            if (studentsEl) studentsEl.textContent = stats.studentsCount > 0 ? String(stats.studentsCount) : "0";
            if (ratingEl) ratingEl.textContent = stats.avgRating ? `${stats.avgRating}/5` : "New";
        }

        const list = Array.isArray(coursesRes?.data) ? coursesRes.data : [];
        const featured = list.find((c) => c.curriculumAvailable) || list[0];
        if (featured && showcaseTitleEl && showcaseDescEl) {
            showcaseTitleEl.textContent = featured.title;
            const summaryText = String(featured.description || "");
            showcaseDescEl.textContent = /SkillTrix Logo\s+ADMIN/i.test(summaryText)
                ? `${featured.category || "SkillTrix Track"} · ${Number(featured.price || 0) <= 0 ? "Free Access" : `₹${Number(featured.price).toLocaleString("en-IN")}`}`
                : summaryText.slice(0, 120) + (summaryText.length > 120 ? "..." : "");
        }
    } catch (_) {
        if (coursesEl && coursesEl.textContent === "...") coursesEl.textContent = "—";
        if (studentsEl && studentsEl.textContent === "...") studentsEl.textContent = "—";
        if (ratingEl && ratingEl.textContent === "...") ratingEl.textContent = "—";
    }

    const demoBtn = document.getElementById("watch-demo-btn");
    const demoModal = document.getElementById("demo-modal");
    const closeDemoBtn = document.getElementById("close-demo-modal");
    const closeDemoModal = () => {
        if (!demoModal) return;
        demoModal.style.display = "none";
    };
    if (demoBtn && demoModal) {
        demoBtn.addEventListener("click", (e) => {
            e.preventDefault();
            demoModal.style.display = "flex";
        });
        demoModal.addEventListener("click", (e) => {
            if (e.target === demoModal) closeDemoModal();
        });
        document.addEventListener("keydown", (e) => {
            if (e.key === "Escape" && demoModal.style.display === "flex") closeDemoModal();
        });
    }
    if (closeDemoBtn && demoModal) {
        closeDemoBtn.addEventListener("click", closeDemoModal);
    }
}
