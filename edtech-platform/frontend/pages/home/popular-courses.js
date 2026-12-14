import { renderUserCoursesGrid } from "../../scripts/courses.js";

export function initPopularCourses() {
    renderUserCoursesGrid("home-courses-grid", { limit: 6 });
}
