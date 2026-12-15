import { requireAdminSession, apiRequest, escapeHtml } from "./admin-auth.js";

document.addEventListener("DOMContentLoaded", async () => {
    const adminUser = await requireAdminSession();
    if (!adminUser) return;

    const tbody = document.getElementById("students-tbody");
    const searchInput = document.getElementById("student-search-input");

    async function loadStudents(search = "") {
        if (!tbody) return;
        const qs = search ? `?search=${encodeURIComponent(search)}` : "";
        try {
            const res = await apiRequest(`/api/students${qs}`);
            const students = (res.data || []).filter((s) => s.role !== "admin" && s.role !== "superadmin");
            if (students.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" class="table-empty-cell">No matching students found.</td></tr>';
                return;
            }

            tbody.innerHTML = "";
            students.forEach((s) => {
                const tr = document.createElement("tr");
                const joinDate = s.createdAt?._seconds
                    ? new Date(s.createdAt._seconds * 1000).toLocaleDateString()
                    : (s.createdAt ? new Date(s.createdAt).toLocaleDateString() : "--");
                const enrolledCount = Array.isArray(s.enrolledCourses) ? s.enrolledCourses.length : 0;

                tr.innerHTML = `
                    <td data-label="Student ID" class="student-id tnum">${escapeHtml(s.studentId || "--")}</td>
                    <td data-label="Full Name"><strong>${escapeHtml(s.displayName || "Student")}</strong></td>
                    <td data-label="Email">${escapeHtml(s.email || "--")}</td>
                    <td data-label="Enrolled Courses" class="tnum">${enrolledCount} Course(s)</td>
                    <td data-label="Join Date" class="tnum">${escapeHtml(joinDate)}</td>
                    <td data-label="Rank"><span class="stx-pill-brand">${escapeHtml(s.rank || "Pending")}</span></td>
                `;
                tbody.appendChild(tr);
            });
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="6" class="table-error-cell">${escapeHtml(err.message)}</td></tr>`;
        }
    }

    if (searchInput) {
        let debounce;
        searchInput.addEventListener("input", () => {
            clearTimeout(debounce);
            debounce = setTimeout(() => loadStudents(searchInput.value.trim()), 250);
        });
    }

    loadStudents();
});
