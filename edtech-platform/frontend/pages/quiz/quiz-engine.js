import { apiRequest, requireAuth } from "../../scripts/api.js";
import { renderQuizQuestionCard } from "../../components/quiz-card.js";
import { showToast } from "../../components/toast.js";

document.addEventListener("DOMContentLoaded", async () => {
    const user = await requireAuth();
    if (!user) return;

    const params = new URLSearchParams(window.location.search);
    const courseId = params.get("courseId") || localStorage.getItem("checkout_course_id") || "course_1";

    const titleEl = document.getElementById("quiz-title");
    const subEl = document.getElementById("quiz-subtitle");
    const questionMount = document.getElementById("quiz-question-mount");
    const progressEl = document.getElementById("quiz-progress");
    const progressBarEl = document.getElementById("quiz-progress-bar");
    const prevBtn = document.getElementById("quiz-prev-btn");
    const nextBtn = document.getElementById("quiz-next-btn");
    const paletteEl = document.getElementById("quiz-palette");
    const statusSummaryEl = document.getElementById("quiz-status-summary");
    const markReviewBtn = document.getElementById("quiz-mark-review-btn");

    let quizData = null;
    let currentIndex = 0;
    const answers = {};
    const markedForReview = new Set();

    try {
        const res = await apiRequest(`/api/quizzes/${encodeURIComponent(courseId)}/questions`);
        quizData = res.data;
    } catch (err) {
        if (titleEl) titleEl.textContent = "Quiz Unavailable";
        if (questionMount) {
            questionMount.innerHTML = "";
            const errP = document.createElement("p");
            errP.style.cssText = "color:var(--stx-danger-ink); text-align:center; padding:1rem;";
            errP.textContent = err.message || "Failed to load quiz.";
            questionMount.appendChild(errP);
        }
        if (prevBtn) prevBtn.style.display = "none";
        if (nextBtn) nextBtn.style.display = "none";
        document.querySelector(".quiz-palette-bar")?.setAttribute("hidden", "true");
        return;
    }

    if (titleEl) titleEl.textContent = quizData.title || "Final Course Quiz";
    if (subEl) subEl.textContent = `Pass with ${quizData.passingScore || 40}%+ to earn your verifiable certificate`;

    const questions = quizData.questions || [];
    if (questions.length === 0) {
        if (questionMount) {
            questionMount.innerHTML = '<p style="color:var(--text-muted); text-align:center; padding:1.5rem;">No questions have been configured for this quiz yet.</p>';
        }
        if (prevBtn) prevBtn.style.display = "none";
        if (nextBtn) nextBtn.style.display = "none";
        document.querySelector(".quiz-palette-bar")?.setAttribute("hidden", "true");
        return;
    }

    function renderPalette() {
        const answeredCount = questions.filter((q) => answers[q.id] !== undefined).length;
        if (statusSummaryEl) {
            const markedNote = markedForReview.size > 0 ? ` · ${markedForReview.size} marked` : "";
            statusSummaryEl.textContent = `Answered ${answeredCount} / ${questions.length}${markedNote}`;
        }
        if (markReviewBtn) {
            const activeQ = questions[currentIndex];
            const isMarked = Boolean(activeQ && markedForReview.has(activeQ.id));
            markReviewBtn.setAttribute("aria-pressed", String(isMarked));
            markReviewBtn.classList.toggle("is-marked-active", isMarked);
            markReviewBtn.textContent = isMarked ? "Marked ✓" : "Mark for Review";
        }
        if (!paletteEl) return;
        paletteEl.innerHTML = "";
        questions.forEach((q, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            const isCurrent = idx === currentIndex;
            const isAnswered = answers[q.id] !== undefined;
            const isMarked = markedForReview.has(q.id);
            const classes = ["quiz-palette-btn", "tnum"];
            if (isCurrent) classes.push("is-current");
            if (isAnswered) classes.push("is-answered");
            if (isMarked) classes.push("is-marked");
            btn.className = classes.join(" ");
            btn.textContent = String(idx + 1);
            const stateBits = [
                isCurrent ? "current" : null,
                isAnswered ? "answered" : "unanswered",
                isMarked ? "marked for review" : null,
            ].filter(Boolean).join(", ");
            btn.setAttribute("aria-label", `Question ${idx + 1}: ${stateBits}`);
            if (isCurrent) btn.setAttribute("aria-current", "true");
            btn.addEventListener("click", () => {
                currentIndex = idx;
                renderCurrentQuestion();
            });
            paletteEl.appendChild(btn);
        });
    }

    function renderCurrentQuestion() {
        const q = questions[currentIndex];
        questionMount.innerHTML = "";
        const card = renderQuizQuestionCard(
            q,
            currentIndex,
            questions.length,
            answers[q.id],
            (selectedIdx) => {
                answers[q.id] = selectedIdx;
                renderPalette();
            }
        );
        questionMount.appendChild(card);

        if (progressEl) {
            progressEl.textContent = `Question ${currentIndex + 1} of ${questions.length}`;
        }
        if (progressBarEl && questions.length > 0) {
            const pct = Math.round(((currentIndex + 1) / questions.length) * 100);
            progressBarEl.style.width = `${pct}%`;
        }
        if (prevBtn) {
            prevBtn.style.visibility = currentIndex === 0 ? "hidden" : "visible";
            prevBtn.disabled = currentIndex === 0;
        }
        if (nextBtn) {
            nextBtn.textContent = currentIndex === questions.length - 1 ? "Submit Quiz" : "Next Question →";
        }
        renderPalette();
    }

    markReviewBtn?.addEventListener("click", () => {
        const activeQ = questions[currentIndex];
        if (!activeQ) return;
        if (markedForReview.has(activeQ.id)) markedForReview.delete(activeQ.id);
        else markedForReview.add(activeQ.id);
        renderPalette();
    });

    if (prevBtn) {
        prevBtn.addEventListener("click", () => {
            if (currentIndex > 0) {
                currentIndex -= 1;
                renderCurrentQuestion();
            }
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener("click", async () => {
            if (currentIndex < questions.length - 1) {
                currentIndex += 1;
                renderCurrentQuestion();
                return;
            }

            const missingIdx = [];
            questions.forEach((q, idx) => {
                if (answers[q.id] === undefined) missingIdx.push(idx + 1);
            });
            if (missingIdx.length > 0) {
                showToast(`Please answer question(s): ${missingIdx.join(", ")} before submitting.`, { type: "warning" });
                currentIndex = missingIdx[0] - 1;
                renderCurrentQuestion();
                return;
            }

            nextBtn.disabled = true;
            nextBtn.textContent = "Submitting...";
            try {
                const submitRes = await apiRequest("/api/quizzes/submit", {
                    method: "POST",
                    body: JSON.stringify({ courseId, answers }),
                });
                sessionStorage.setItem(`quiz_result_${courseId}`, JSON.stringify(submitRes.data));
                window.location.href = `quiz-result.html?courseId=${encodeURIComponent(courseId)}`;
            } catch (err) {
                showToast("Quiz submission failed: " + err.message, { type: "error" });
                nextBtn.disabled = false;
                nextBtn.textContent = "Submit Quiz";
            }
        });
    }

    renderCurrentQuestion();
});
