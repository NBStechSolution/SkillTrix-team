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

    let quizData = null;
    let currentIndex = 0;
    const answers = {};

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
        return;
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
    }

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
            const currentQ = questions[currentIndex];
            if (answers[currentQ.id] === undefined) {
                showToast("Please select an answer before continuing.", { type: "warning" });
                return;
            }

            if (currentIndex < questions.length - 1) {
                currentIndex += 1;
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
