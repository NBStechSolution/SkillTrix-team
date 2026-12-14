import { apiRequest } from "../../scripts/api.js";

export async function fetchCourseProgress(courseId) {
    const res = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}/progress`);
    return res.data;
}

export async function saveLessonProgress(courseId, payload, { keepalive = false } = {}) {
    const res = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}/progress`, {
        method: "PUT",
        keepalive,
        body: JSON.stringify(payload),
    });
    return res.data;
}

export async function fetchCourseNotes(courseId) {
    const res = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}/notes`);
    return res.data?.content || "";
}

export async function saveCourseNotes(courseId, content) {
    const res = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}/notes`, {
        method: "PUT",
        body: JSON.stringify({ content }),
    });
    return res.data;
}
