import { apiRequest, requireAuth, escapeHtml } from "../../scripts/api.js";
import { showToast, flashToast } from "../../components/toast.js";

document.addEventListener("DOMContentLoaded", async () => {
    const user = await requireAuth();
    if (!user) return;

    const params = new URLSearchParams(window.location.search);
    const courseId = params.get("courseId") || localStorage.getItem("checkout_course_id") || "course_1";

    let result = null;
    try {
        const cached = sessionStorage.getItem(`quiz_result_${courseId}`);
        if (cached) result = JSON.parse(cached);
    } catch (_) {}

    if (!result) {
        try {
            const res = await apiRequest(`/api/quizzes/${encodeURIComponent(courseId)}`);
            result = res.data;
        } catch (err) {
            flashToast("No quiz result found for this course.", "warning");
            window.location.href = `quiz.html?courseId=${encodeURIComponent(courseId)}`;
            return;
        }
    }

    const scoreCircle = document.getElementById("result-score-circle");
    const scoreRingCircle = document.getElementById("result-score-ring-circle");
    const statusPill = document.getElementById("result-status-pill");
    const statusTitle = document.getElementById("result-status-title");
    const statusDesc = document.getElementById("result-status-desc");
    const subtitleEl = document.getElementById("result-course-subtitle");
    const certBtn = document.getElementById("request-cert-btn");

    const score = Math.max(0, Math.min(100, Number(result.score || 0)));
    const passed = result.passed !== undefined ? Boolean(result.passed) : score >= 40;
    const strokeColor = passed ? "#059669" : "#DC2626";
    const textInkVar = passed ? "var(--stx-success-ink)" : "var(--stx-danger-ink)";

    if (subtitleEl) {
        subtitleEl.textContent = `You completed the ${result.courseTitle || "Course"} Final Quiz (${result.correctCount ?? "-"}/${result.totalQuestions ?? "-"} correct).`;
    }
    if (scoreCircle) {
        scoreCircle.textContent = `${score}%`;
        scoreCircle.style.borderColor = "transparent";
        scoreCircle.style.color = textInkVar;
    }
    if (scoreRingCircle) {
        const radius = 52;
        const circumference = 2 * Math.PI * radius;
        const offset = circumference - (score / 100) * circumference;
        scoreRingCircle.style.strokeDasharray = `${circumference}`;
        scoreRingCircle.style.strokeDashoffset = `${offset}`;
        scoreRingCircle.style.stroke = strokeColor;
    }
    if (statusPill) {
        statusPill.className = passed ? "stx-pill-success result-status-pill" : "stx-pill-danger result-status-pill";
        statusPill.textContent = passed ? "Passed" : "Needs Review";
    }
    if (statusTitle) {
        statusTitle.textContent = passed ? `Passed (${result.rank} Rank)` : "Not Passed Yet";
        statusTitle.style.color = textInkVar;
    }
    if (statusDesc) {
        statusDesc.textContent = passed
            ? `You scored above the ${result.passingScore || 40}% threshold and qualified for a SkillTrix Certificate.`
            : `Score at least ${result.passingScore || 40}% to unlock your certificate. You can retake the quiz anytime!`;
    }

    if (certBtn) {
        if (!passed) {
            certBtn.textContent = "Retake Quiz →";
            certBtn.href = `quiz.html?courseId=${encodeURIComponent(courseId)}`;
        } else {
            certBtn.addEventListener("click", async (e) => {
                e.preventDefault();
                certBtn.textContent = "Requesting Certificate...";
                try {
                    const reqRes = await apiRequest("/api/certificates/request", {
                        method: "POST",
                        body: JSON.stringify({ courseId }),
                    });
                    window.location.href = `certificate.html?id=${encodeURIComponent(reqRes.certificateId)}`;
                } catch (err) {
                    showToast("Could not request certificate: " + err.message, { type: "error" });
                    certBtn.textContent = "Request / View Certificate →";
                }
            });
        }
    }

    // Detailed Answer Review (populated when submitted in this session)
    const reviewSection = document.getElementById("quiz-review-section");
    const reviewList = document.getElementById("quiz-review-list");
    const reviewPill = document.getElementById("quiz-review-pill");
    const reviewItems = Array.isArray(result.questionReview) ? result.questionReview : [];
    if (reviewSection && reviewList && reviewItems.length > 0) {
        reviewSection.hidden = false;
        const okCount = reviewItems.filter((item) => item.isCorrect).length;
        if (reviewPill) reviewPill.textContent = `${okCount}/${reviewItems.length} Correct`;
        reviewList.innerHTML = reviewItems.map((item, idx) => {
            const opts = Array.isArray(item.options) ? item.options : [];
            const selectedText = item.selectedIndex !== null && opts[item.selectedIndex] !== undefined
                ? opts[item.selectedIndex]
                : "Not answered";
            const correctText = opts[item.correctIndex] !== undefined ? opts[item.correctIndex] : "—";
            const badgeClass = item.isCorrect ? "stx-pill-success" : "stx-pill-danger";
            const badgeLabel = item.isCorrect ? "Correct" : (item.selectedIndex === null ? "Skipped" : "Incorrect");
            return `
                <article class="quiz-review-item ${item.isCorrect ? "is-correct" : "is-wrong"}">
                    <div class="quiz-review-top">
                        <strong>Q${idx + 1}. ${escapeHtml(item.question || "")}</strong>
                        <span class="stx-pill ${badgeClass}">${badgeLabel}</span>
                    </div>
                    <p class="quiz-review-answer"><span>Your answer:</span> <strong>${escapeHtml(selectedText)}</strong></p>
                    ${item.isCorrect ? "" : `<p class="quiz-review-answer is-key"><span>Correct answer:</span> <strong>${escapeHtml(correctText)}</strong></p>`}
                    ${item.explanation ? `<p class="quiz-review-explanation">${escapeHtml(item.explanation)}</p>` : ""}
                </article>
            `;
        }).join("");
    }
});
