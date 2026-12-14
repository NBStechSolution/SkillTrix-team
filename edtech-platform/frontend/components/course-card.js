import { apiRequest, escapeHtml, getCachedUser, waitForAuthUser } from "../scripts/api.js";
import { ICONS, getCourseArtworkSvg } from "./icons.js";
import { showToast } from "./toast.js";

function countLessons(course) {
    if (!course || !Array.isArray(course.modules)) return 0;
    return course.modules.reduce((sum, m) => sum + (Array.isArray(m.lessons) ? m.lessons.length : 0), 0);
}

function cleanCourseDescription(raw) {
    const desc = String(raw || "").trim();
    if (!desc) return "Course description coming soon.";
    if (/SkillTrix Logo\s+ADMIN/i.test(desc) || /Curriculum Lessons.*Final Quiz Builder/i.test(desc)) {
        return "Structured hands-on SkillTrix cohort track. Course overview is being refreshed by the academic team.";
    }
    return desc;
}

export function renderCourseCard(course, { isEnrolled = false } = {}) {
    const cat = String(course.category || "Course").trim();
    const catLower = cat.toLowerCase();
    let tagClass = "tag-web";
    if (catLower.includes("data") || catLower.includes("ai")) tagClass = "tag-python";
    if (catLower.includes("design")) tagClass = "tag-design";

    let priceClass = "price-blue";
    if (course.theme === "bg-emerald" || course.theme === "bg-grad-green") priceClass = "price-green";
    if (course.theme === "bg-rose") priceClass = "price-red";

    const instructorName = course.instructor || "SkillTrix Instructor";
    const initial = escapeHtml(instructorName.charAt(0).toUpperCase());
    const reviewsCount = Number(course.reviewsCnt || 0);
    const rawRating = Number(course.rating || 0);
    const hasVerifiedRating = rawRating > 0 && reviewsCount > 0;
    const lessonTotal = course.lessonCount !== undefined ? Number(course.lessonCount) : countLessons(course);
    const curriculumAvailable = course.curriculumAvailable !== undefined ? Boolean(course.curriculumAvailable) : lessonTotal > 0;
    const enrolledTotal = Number(course.enrolled || 0);
    const hasSafeThumb = typeof course.thumbnailUrl === "string" && /^https?:\/\//i.test(course.thumbnailUrl.trim());
    const numericPrice = Number(course.price || 0);
    const isFree = numericPrice <= 0;
    const priceLabel = isFree ? "Free" : `₹${numericPrice.toLocaleString("en-IN")}`;
    const safeDesc = cleanCourseDescription(course.description);

    const card = document.createElement("article");
    card.className = "course-card";
    card.innerHTML = `
        <div class="course-img ${escapeHtml(course.theme || "bg-indigo")}">
            ${getCourseArtworkSvg(cat)}
            ${hasSafeThumb ? `<img class="course-cover-img" src="${escapeHtml(course.thumbnailUrl.trim())}" alt="${escapeHtml(course.title)} cover" width="320" height="180" loading="lazy">` : ""}
            <div class="course-category-overlay">
                <span class="course-tag ${tagClass}">${escapeHtml(cat)}</span>
                <div class="stx-cluster" style="gap:0.35rem;">
                    ${isEnrolled ? '<span class="stx-pill stx-pill-success">Enrolled</span>' : (isFree ? '<span class="stx-pill stx-pill-brand">Free Track</span>' : "")}
                    ${!curriculumAvailable ? '<span class="stx-pill stx-pill-warn">Curriculum Pending</span>' : ""}
                </div>
            </div>
        </div>
        <div class="course-info">
            <div class="course-meta-row">
                ${
                    hasVerifiedRating
                        ? `<span class="course-meta-item course-rating-badge">★ <span class="tnum">${rawRating.toFixed(1)}</span> <span style="color:var(--text-muted); font-weight:500;">(${reviewsCount})</span></span>`
                        : '<span class="stx-pill stx-pill-neutral">New Track</span>'
                }
                ${lessonTotal > 0 ? `<span class="course-meta-item">${ICONS.layers} <span class="tnum">${lessonTotal}</span> lesson${lessonTotal === 1 ? "" : "s"}</span>` : '<span class="course-meta-item">Lessons pending</span>'}
                ${enrolledTotal > 0 ? `<span class="course-meta-item tnum">${enrolledTotal.toLocaleString("en-IN")} learners</span>` : ""}
            </div>
            <h3>${escapeHtml(course.title)}</h3>
            <p class="course-desc-clamp">${escapeHtml(safeDesc)}</p>
            <div class="course-footer">
                <div class="instructor">
                    <div class="avatar" style="background:var(--brand-gradient);">${initial}</div>
                    <span>${escapeHtml(instructorName)}</span>
                </div>
                <div class="price tnum ${isFree ? "price-green" : priceClass}">${priceLabel}</div>
            </div>
            <div style="display: flex; gap: 0.6rem; margin-top: 1.15rem;">
                ${
                    isEnrolled
                        ? `<a href="course-details.html?id=${encodeURIComponent(course.id)}" class="btn-primary btn-rect btn-sm" style="flex:1;">Continue Learning</a>`
                        : !curriculumAvailable
                            ? `<a href="course-details.html?id=${encodeURIComponent(course.id)}" class="btn-secondary btn-rect btn-sm" style="flex:1;">Preview Overview</a>`
                            : isFree
                                ? `<button type="button" data-free-enroll="${escapeHtml(course.id)}" class="btn-primary btn-rect btn-sm" style="flex:1;">Enroll Free</button>
                                   <a href="course-details.html?id=${encodeURIComponent(course.id)}" class="btn-secondary btn-rect btn-sm">Preview</a>`
                                : `<button type="button" data-enroll="${escapeHtml(course.id)}" class="btn-primary btn-rect btn-sm" style="flex:1;">Enroll Now</button>
                                   <a href="course-details.html?id=${encodeURIComponent(course.id)}" class="btn-secondary btn-rect btn-sm">Preview</a>`
                }
            </div>
        </div>
    `;

    const coverImg = card.querySelector(".course-cover-img");
    if (coverImg) {
        coverImg.addEventListener("error", () => coverImg.remove());
    }

    const freeEnrollBtn = card.querySelector("[data-free-enroll]");
    if (freeEnrollBtn) {
        freeEnrollBtn.addEventListener("click", async () => {
            const fbUser = await waitForAuthUser();
            const cached = getCachedUser();
            if (!fbUser && !cached?.token) {
                const dest = encodeURIComponent(`${window.location.origin}/frontend/public/course-details.html?id=${course.id}`);
                window.location.href = `login.html?redirect=${dest}`;
                return;
            }
            freeEnrollBtn.disabled = true;
            freeEnrollBtn.textContent = "Enrolling...";
            try {
                await apiRequest(`/api/courses/${encodeURIComponent(course.id)}/enroll`, { method: "POST" });
                showToast("Enrolled! Opening course player...", { type: "success" });
                window.location.href = `course-details.html?id=${encodeURIComponent(course.id)}`;
            } catch (err) {
                showToast(err.message || "Could not enroll in free course.", { type: "error" });
                freeEnrollBtn.disabled = false;
                freeEnrollBtn.textContent = "Enroll Free";
            }
        });
    }

    const enrollBtn = card.querySelector("[data-enroll]");
    if (enrollBtn) {
        enrollBtn.addEventListener("click", () => {
            localStorage.setItem("checkout_course_id", course.id);
            window.location.href = `checkout.html?courseId=${encodeURIComponent(course.id)}`;
        });
    }

    return card;
}
