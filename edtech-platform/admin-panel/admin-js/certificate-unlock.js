import {
    requireAdminSession,
    apiRequest,
    escapeHtml,
    unlockCertificateAction,
    downloadCertificateAdmin,
    showToast,
} from "./admin-auth.js";

document.addEventListener("DOMContentLoaded", async () => {
    const adminUser = await requireAdminSession();
    if (!adminUser) return;

    const tbody = document.getElementById("certificates-tbody");

    async function loadCertificates() {
        if (!tbody) return;
        try {
            const res = await apiRequest("/api/certificates");
            const certs = res.data || [];
            if (certs.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6" class="table-empty-cell">No certificates requested or issued yet.</td></tr>';
                return;
            }

            tbody.innerHTML = "";
            certs.forEach((c) => {
                const tr = document.createElement("tr");
                const isUnlocked = c.status === "unlocked";
                const rawDate = c.completionDate || c.unlockedAt;
                const dateVal = rawDate?._seconds
                    ? new Date(rawDate._seconds * 1000).toLocaleDateString()
                    : (rawDate ? String(rawDate) : "--");
                tr.innerHTML = `
                    <td data-label="Cert ID" class="student-id tnum">${escapeHtml(c.certificateId)}</td>
                    <td data-label="Student"><strong>${escapeHtml(c.studentName || "--")}</strong></td>
                    <td data-label="Course">${escapeHtml(c.courseName || "--")}</td>
                    <td data-label="Date" class="tnum">${escapeHtml(dateVal)}</td>
                    <td data-label="Grade" class="tnum"><span class="stx-pill-brand">${escapeHtml(c.rank || "--")}</span> (${Number(c.score || 0)}%)</td>
                    <td data-label="Action"></td>
                `;

                const actionTd = tr.lastElementChild;
                if (isUnlocked) {
                    const dlBtn = document.createElement("button");
                    dlBtn.className = "btn-view";
                    dlBtn.textContent = "Download PDF";
                    dlBtn.addEventListener("click", async () => {
                        try {
                            await downloadCertificateAdmin(c.certificateId);
                        } catch (err) {
                            showToast(err.message || "Download failed.", { type: "error" });
                        }
                    });
                    actionTd.appendChild(dlBtn);
                } else {
                    const approveBtn = document.createElement("button");
                    approveBtn.className = "btn-approve";
                    approveBtn.textContent = "Approve & Unlock";
                    approveBtn.addEventListener("click", async () => {
                        approveBtn.disabled = true;
                        approveBtn.textContent = "Generating...";
                        try {
                            await unlockCertificateAction(c.certificateId, loadCertificates);
                            showToast("Certificate unlocked and PDF generated.", { type: "success" });
                        } catch (err) {
                            showToast("Unlock failed: " + err.message, { type: "error" });
                            approveBtn.disabled = false;
                            approveBtn.textContent = "Approve & Unlock";
                        }
                    });
                    actionTd.appendChild(approveBtn);
                }
                tbody.appendChild(tr);
            });
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="6" class="table-error-cell">${escapeHtml(err.message)}</td></tr>`;
        }
    }

    loadCertificates();
});
