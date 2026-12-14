import { apiRequest, getCachedUser, waitForAuthUser } from "./api.js";
import { renderCourseCard } from "../components/course-card.js";
import { renderCourseSkeletons } from "../components/skeletons.js";

export async function fetchCourses({ category = "", search = "" } = {}) {
    const params = new URLSearchParams();
    if (category && category !== "All") params.set("category", category);
    if (search) params.set("search", search);
    const qs = params.toString() ? `?${params.toString()}` : "";
    const res = await apiRequest(`/api/courses${qs}`, { auth: false });
    return res.data || [];
}

function sortCourses(courses, sortBy = "popular") {
    const list = [...courses];
    if (sortBy === "price_asc") {
        return list.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
    }
    if (sortBy === "price_desc") {
        return list.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
    }
    if (sortBy === "rating") {
        return list.sort((a, b) => Number(b.rating || 0) - Number(a.rating || 0));
    }
    return list.sort((a, b) => Number(b.enrolled || 0) - Number(a.enrolled || 0));
}

export async function renderUserCoursesGrid(containerId, filters = {}) {
    const container = document.getElementById(containerId);
    if (!container) return;

    const countBadge = document.getElementById("courses-result-count");
    renderCourseSkeletons(container, 3);

    try {
        const [rawCourses, fbUser] = await Promise.all([
            fetchCourses(filters),
            waitForAuthUser(),
        ]);

        const sorted = sortCourses(rawCourses, filters.sort || "popular");
        const courses = Number(filters.limit) > 0 ? sorted.slice(0, Number(filters.limit)) : sorted;
        if (countBadge) {
            countBadge.textContent = `${courses.length} course${courses.length === 1 ? "" : "s"}`;
        }

        let enrolledIds = new Set();
        if (fbUser) {
            try {
                const profileRes = await apiRequest("/api/auth/profile");
                (profileRes.data?.enrolledCourses || []).forEach((id) => enrolledIds.add(id));
            } catch (_) {
                const cached = getCachedUser();
                (cached?.enrolledCourses || []).forEach((id) => enrolledIds.add(id));
            }
        }

        container.innerHTML = "";
        if (courses.length === 0) {
            container.innerHTML = '<div class="stx-empty-state"><strong>No matching courses found</strong><p>Try clearing your search term or selecting All Categories.</p></div>';
            return;
        }

        courses.forEach((course) => {
            const card = renderCourseCard(course, { isEnrolled: enrolledIds.has(course.id) });
            container.appendChild(card);
        });
    } catch (error) {
        console.error("Failed to load courses:", error);
        if (countBadge) countBadge.textContent = "Unavailable";
        container.innerHTML = '<div class="stx-empty-state" style="border-color: var(--danger); color: var(--danger);"><strong>Could not load courses</strong><p>Please check your connection or make sure the backend server is running.</p></div>';
    }
}

window.enrollCourse = function (courseId) {
    localStorage.setItem("checkout_course_id", courseId);
    window.location.href = `checkout.html?courseId=${encodeURIComponent(courseId)}`;
};
