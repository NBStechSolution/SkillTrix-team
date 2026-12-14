import { apiRequest } from "../../scripts/api.js";

document.addEventListener("DOMContentLoaded", () => {
    const input = document.getElementById("verify-cert-input");
    const btn = document.getElementById("verify-cert-btn");
    const resultBox = document.getElementById("verify-result-box");
    const errorBox = document.getElementById("verify-error-box");

    async function runVerification(certId) {
        const cleanId = String(certId || "").trim();
        if (!cleanId) return;

        if (resultBox) resultBox.style.display = "none";
        if (errorBox) errorBox.style.display = "none";

        try {
            const res = await apiRequest(`/api/certificates/verify/${encodeURIComponent(cleanId)}`, { auth: false });
            const c = res.data;
            document.getElementById("verify-student-name").textContent = c.studentName || "--";
            document.getElementById("verify-course-name").textContent = c.courseName || "--";
            document.getElementById("verify-score-rank").textContent = `${c.score}% (${c.rank} Rank)`;
            document.getElementById("verify-issue-date").textContent = c.completionDate || "--";
            if (resultBox) resultBox.style.display = "block";
        } catch (err) {
            if (errorBox) {
                errorBox.textContent = err.message || "Certificate Invalid or Not Found";
                errorBox.style.display = "block";
            }
        }
    }

    if (btn && input) {
        btn.addEventListener("click", () => runVerification(input.value));
        input.addEventListener("keypress", (e) => {
            if (e.key === "Enter") runVerification(input.value);
        });
    }

    const params = new URLSearchParams(window.location.search);
    const idFromUrl = params.get("id") || params.get("certId");
    if (idFromUrl && input) {
        input.value = idFromUrl;
        runVerification(idFromUrl);
    }
});
