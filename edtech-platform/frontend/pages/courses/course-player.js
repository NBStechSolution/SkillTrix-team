import { apiRequest, escapeHtml, getCachedUser, waitForAuthUser, bindLogoutButtons } from "../../scripts/api.js";
import { fetchCourseProgress, saveLessonProgress, fetchCourseNotes, saveCourseNotes } from "./course-progress.js";
import { createLessonPlayerController, shouldSaveProgress, formatTimestampTag, extractNoteTimestamps, validateResumeTimestamp } from "./player-helpers.js";
import { renderReviewCard } from "../../components/review-card.js";

function cleanOverviewDescription(raw) {
    const desc = String(raw || "").trim();
    if (!desc) return "Course overview coming soon.";
    if (/SkillTrix Logo\s+ADMIN/i.test(desc) || /Curriculum Lessons.*Final Quiz Builder/i.test(desc)) {
        return "Structured hands-on SkillTrix cohort track. Course overview is being refreshed by the academic team.";
    }
    return desc;
}

function buildPublicOutcomes(course) {
    if (Array.isArray(course.outcomes) && course.outcomes.length > 0) {
        return course.outcomes.slice(0, 6);
    }
    const items = [];
    (course.modules || []).forEach((m) => {
        if (m?.title && items.length < 4) items.push(`Master ${m.title.replace(/^Module\s+\d+\s*:\s*/i, "")}`);
    });
    if (items.length === 0) {
        items.push(`Structured ${course.category || "SkillTrix"} foundations taught by ${course.instructor || "SkillTrix Instructor"}`);
        items.push("Server-verified final assessment & QR-verifiable completion certificate");
    } else {
        items.push("Hands-on final quiz & QR-verified completion certificate");
    }
    return items;
}

document.addEventListener("DOMContentLoaded", async () => {
    bindLogoutButtons();
    const params = new URLSearchParams(window.location.search);
    const courseId = params.get("id") || localStorage.getItem("checkout_course_id") || "course_1";

    const fbUser = await waitForAuthUser();
    let user = null;
    if (fbUser) {
        try {
            const profRes = await apiRequest("/api/auth/profile");
            const profile = profRes.data || {};
            user = {
                uid: profile.uid || fbUser.uid,
                email: profile.email || fbUser.email,
                role: profile.role || "student",
                name: profile.displayName || fbUser.displayName || "Student",
                enrolledCourses: profile.enrolledCourses || [],
            };
        } catch (_) {
            user = getCachedUser();
        }
    }

    const navAccountLink = document.getElementById("player-nav-account-link");
    if (navAccountLink && !user) {
        navAccountLink.textContent = "Log In";
        navAccountLink.href = `login.html?redirect=${encodeURIComponent(window.location.href)}`;
    } else if (navAccountLink && (user?.role === "admin" || user?.role === "superadmin")) {
        navAccountLink.textContent = "Admin Panel";
        navAccountLink.href = "../../admin-panel/admin-dashboard.html";
    }

    const titleEl = document.getElementById("player-course-title");
    const descEl = document.getElementById("player-course-desc");
    const metaEl = document.getElementById("course-preview-meta");
    const outcomesEl = document.getElementById("course-outcomes-box");
    const modulesEl = document.getElementById("course-modules-container");
    const videoEl = document.getElementById("main-video");
    const unavailableBanner = document.getElementById("video-unavailable-banner");
    const unavailableMsg = document.getElementById("video-unavailable-msg");
    const retryVideoBtn = document.getElementById("video-retry-btn");
    const playerStatusEl = document.getElementById("player-status-msg");
    const lessonSummaryEl = document.getElementById("lesson-summary-text");
    const completeBtn = document.getElementById("mark-complete-btn");
    const downloadNotesBtn = document.getElementById("download-notes-btn");
    const quizBtn = document.getElementById("take-quiz-btn");
    const quizHint = document.getElementById("quiz-unlock-hint");
    const progressTextEl = document.getElementById("course-progress-pct");
    const progressBarEl = document.getElementById("course-progress-bar");
    const prevLessonBtn = document.getElementById("prev-lesson-btn");
    const nextLessonBtn = document.getElementById("next-lesson-btn");
    const speedSelect = document.getElementById("playback-speed-select");
    const reviewsListEl = document.getElementById("course-reviews-list");
    const reviewForm = document.getElementById("course-review-form");

    let course = null;
    let progress = { completedLessons: [], lastLessonId: null, timestamp: 0, progressPercent: 0 };
    let activeLesson = null;
    let lastSavedSnapshot = null;
    let saveInFlight = false;
    const pendingKey = `pending_progress_${user?.uid || "guest"}_${courseId}`;

    try {
        const courseRes = await apiRequest(`/api/courses/${encodeURIComponent(courseId)}`, { auth: Boolean(fbUser) });
        course = courseRes.data;
    } catch (err) {
        if (titleEl) titleEl.textContent = "Course Not Found";
        if (descEl) descEl.textContent = err.message || "The requested course could not be loaded.";
        if (unavailableBanner) {
            unavailableBanner.style.display = "flex";
            if (unavailableMsg) unavailableMsg.textContent = "Course unavailable or unpublished.";
            if (retryVideoBtn) {
                retryVideoBtn.textContent = "Browse Course Catalog";
                retryVideoBtn.onclick = () => { window.location.href = "courses.html"; };
            }
        }
        return;
    }

    const isAdmin = Boolean(user && (user.role === "admin" || user.role === "superadmin"));
    const isEnrolled = Boolean(
        course.isEnrolled ||
        isAdmin ||
        (user && Array.isArray(user.enrolledCourses) && user.enrolledCourses.includes(course.id))
    );
    const totalLessons = Number(
        course.lessonCount !== undefined
            ? course.lessonCount
            : (course.modules || []).reduce((s, m) => s + (Array.isArray(m.lessons) ? m.lessons.length : 0), 0)
    );
    const curriculumAvailable = course.curriculumAvailable !== undefined ? Boolean(course.curriculumAvailable) : totalLessons > 0;
    const isFreeCourse = Number(course.price || 0) <= 0;
    const priceDisplay = isFreeCourse ? "Free Access" : `₹${Number(course.price || 0).toLocaleString("en-IN")}`;

    if (titleEl) titleEl.textContent = course.title;
    if (descEl) descEl.textContent = cleanOverviewDescription(course.description);
    if (quizBtn) quizBtn.href = `quiz.html?courseId=${encodeURIComponent(course.id)}`;

    if (metaEl) {
        const pills = [
            `<span class="stx-pill stx-pill-brand">${escapeHtml(course.category || "Course")}</span>`,
            `<span class="stx-pill stx-pill-neutral">Instructor: ${escapeHtml(course.instructor || "SkillTrix Faculty")}</span>`,
            `<span class="stx-pill ${isFreeCourse ? "stx-pill-success" : "stx-pill-neutral"} tnum">${priceDisplay}</span>`,
            curriculumAvailable
                ? `<span class="stx-pill stx-pill-neutral tnum">${totalLessons} lesson${totalLessons === 1 ? "" : "s"}</span>`
                : '<span class="stx-pill stx-pill-warn">Curriculum Pending</span>',
        ];
        if (Number(course.reviewsCnt || 0) > 0 && Number(course.rating || 0) > 0) {
            pills.push(`<span class="stx-pill stx-pill-neutral tnum">★ ${Number(course.rating).toFixed(1)} (${Number(course.reviewsCnt)})</span>`);
        }
        if (isAdmin) {
            pills.push(`<a href="../../admin-panel/add-course.html?edit=${encodeURIComponent(course.id)}" class="stx-pill stx-pill-brand">Admin: Edit Course</a>`);
        }
        metaEl.innerHTML = pills.join("");
    }

    async function loadPublicReviews() {
        if (!reviewsListEl) return;
        try {
            const items = Array.isArray(course.reviews)
                ? course.reviews
                : ((await apiRequest(`/api/reviews/course/${encodeURIComponent(course.id)}`, { auth: false })).data || []);
            reviewsListEl.innerHTML = "";
            if (items.length === 0) {
                reviewsListEl.innerHTML = '<p style="color:var(--text-muted);">No student reviews yet.</p>';
                return;
            }
            const revBadge = document.getElementById("reviews-tab-count");
            if (revBadge) {
                revBadge.textContent = String(items.length);
                revBadge.hidden = false;
            }
            items.forEach((r) => reviewsListEl.appendChild(renderReviewCard(r)));
        } catch (_) {}
    }

    if (!isEnrolled) {
        if (progressTextEl) {
            progressTextEl.textContent = user ? "Preview Mode" : "Public Syllabus Preview";
        }
        if (outcomesEl) {
            const outcomes = buildPublicOutcomes(course);
            outcomesEl.hidden = false;
            outcomesEl.innerHTML = `
                <h3>What You&apos;ll Cover</h3>
                <ul class="preview-outcomes-list">
                    ${outcomes.map((item) => `<li>✓ ${escapeHtml(item)}</li>`).join("")}
                </ul>
            `;
        }
        if (unavailableBanner) {
            unavailableBanner.style.display = "flex";
            if (!curriculumAvailable) {
                if (unavailableMsg) {
                    unavailableMsg.textContent = "Curriculum Pending — Lessons for this course are still being prepared. Purchase and enrollment are currently paused.";
                }
                if (retryVideoBtn) {
                    retryVideoBtn.textContent = "Browse Ready Courses";
                    retryVideoBtn.onclick = () => { window.location.href = "courses.html"; };
                }
            } else {
                if (unavailableMsg) {
                    unavailableMsg.textContent = user
                        ? (isFreeCourse
                            ? "Preview Mode — Enroll free to unlock full video lessons, cloud notes, and your verified certificate."
                            : `Preview Mode — Enroll in "${course.title}" (${priceDisplay}) to unlock lessons, assignments, and your certificate.`)
                        : `Guest Preview — Review the syllabus below. Sign in to ${isFreeCourse ? "enroll free" : `unlock full lessons (${priceDisplay})`}.`;
                }
                if (retryVideoBtn) {
                    retryVideoBtn.textContent = user
                        ? (isFreeCourse ? "Enroll Free & Start Learning" : `Enroll Now (${priceDisplay})`)
                        : (isFreeCourse ? "Log In to Enroll Free" : `Log In to Enroll (${priceDisplay})`);
                    retryVideoBtn.onclick = async () => {
                        if (!user) {
                            const postLoginUrl = isFreeCourse
                                ? window.location.href
                                : `${window.location.origin}/frontend/public/checkout.html?courseId=${encodeURIComponent(course.id)}`;
                            window.location.href = `login.html?redirect=${encodeURIComponent(postLoginUrl)}`;
                            return;
                        }
                        if (isFreeCourse) {
                            retryVideoBtn.disabled = true;
                            retryVideoBtn.textContent = "Enrolling...";
                            try {
                                await apiRequest(`/api/courses/${encodeURIComponent(course.id)}/enroll`, { method: "POST" });
                                window.location.reload();
                            } catch (err) {
                                if (playerStatusEl) {
                                    playerStatusEl.textContent = err.message || "Enrollment failed.";
                                    playerStatusEl.style.color = "var(--stx-danger-ink)";
                                }
                                retryVideoBtn.disabled = false;
                                retryVideoBtn.textContent = "Enroll Free & Start Learning";
                            }
                        } else {
                            window.location.href = `checkout.html?courseId=${encodeURIComponent(course.id)}`;
                        }
                    };
                }
            }
        }
        document.querySelector(".player-toolbar")?.setAttribute("hidden", "true");
        document.querySelector(".player-actions-row")?.setAttribute("hidden", "true");
        document.querySelector(".player-widgets-grid")?.setAttribute("hidden", "true");
        document.getElementById("player-workspace-tabs")?.setAttribute("hidden", "true");
        document.getElementById("panel-notes")?.setAttribute("hidden", "true");
        document.getElementById("panel-assignments")?.setAttribute("hidden", "true");
        if (reviewForm) reviewForm.setAttribute("hidden", "true");
        if (quizBtn) quizBtn.style.display = "none";
        if (quizHint) {
            quizHint.textContent = user
                ? "Enroll in this course to unlock the Final Quiz and QR Certificate."
                : "Log in and enroll to unlock assessments and certificates.";
        }
        if (modulesEl) {
            const modules = Array.isArray(course.modules) ? course.modules : [];
            const syllabusPreview = modules.length > 0
                ? modules.map((m) => `
                    <div class="module">
                        <h3>${escapeHtml(m.title)}</h3>
                        <div class="stx-stack" style="gap:0.45rem;">
                            ${(m.lessons || []).map((l) => `
                                <div class="preview-syllabus-row">
                                    <span aria-hidden="true">🔒</span>
                                    <span style="flex:1;">${escapeHtml(l.title)}</span>
                                    <span class="stx-caption tnum">${escapeHtml(l.duration || "")}</span>
                                </div>
                            `).join("")}
                        </div>
                    </div>
                `).join("")
                : '<div class="stx-empty-state" style="padding:1.5rem;"><strong>Curriculum Pending</strong><p class="stx-body-sm">Module &amp; lesson outline has not been published yet.</p></div>';

            let ctaHtml = "";
            if (!curriculumAvailable) {
                ctaHtml = `<a href="courses.html" class="btn-secondary btn-sm btn-rect btn-block">Explore Available Courses</a>`;
            } else if (!user) {
                const targetUrl = isFreeCourse
                    ? window.location.href
                    : `${window.location.origin}/frontend/public/checkout.html?courseId=${encodeURIComponent(course.id)}`;
                ctaHtml = `<a href="login.html?redirect=${encodeURIComponent(targetUrl)}" class="btn-primary btn-sm btn-rect btn-block">${isFreeCourse ? "Log In to Enroll Free" : `Log In to Enroll (${priceDisplay})`}</a>`;
            } else if (isFreeCourse) {
                ctaHtml = `<button type="button" id="sidebar-free-enroll-btn" class="btn-primary btn-sm btn-rect btn-block">Enroll Free</button>`;
            } else {
                ctaHtml = `<a href="checkout.html?courseId=${encodeURIComponent(course.id)}" class="btn-primary btn-sm btn-rect btn-block">Enroll Now (${priceDisplay})</a>`;
            }

            modulesEl.innerHTML = `
                ${syllabusPreview}
                <div class="preview-cta-card">
                    <p style="margin-bottom:0.85rem; font-size:0.88rem; color:var(--text-muted);">${curriculumAvailable ? "Enroll to unlock protected video lessons, study notes, assignments, and QR certificates." : "Check back shortly once lessons are uploaded."}</p>
                    ${ctaHtml}
                </div>
            `;
            document.getElementById("sidebar-free-enroll-btn")?.addEventListener("click", () => retryVideoBtn?.click());
        }
        await loadPublicReviews();
        return;
    }

    try {
        progress = await fetchCourseProgress(course.id);
        lastSavedSnapshot = {
            lastLessonId: progress.lastLessonId,
            timestamp: Number(progress.timestamp || 0),
        };
    } catch (_) {}

    // Flush any previously queued offline progress
    const pendingRaw = localStorage.getItem(pendingKey);
    if (pendingRaw && navigator.onLine !== false) {
        try {
            const pendingPayload = JSON.parse(pendingRaw);
            progress = await saveLessonProgress(course.id, pendingPayload);
            localStorage.removeItem(pendingKey);
        } catch (_) {}
    }

    const allLessons = [];
    (course.modules || []).forEach((mod) => {
        (mod.lessons || []).forEach((lesson) => allLessons.push(lesson));
    });

    function setPlayerStatus(text, isError = false) {
        if (!playerStatusEl) return;
        playerStatusEl.textContent = text;
        playerStatusEl.style.color = isError ? "var(--stx-danger-ink)" : "var(--text-muted)";
    }

    async function persistProgress(payload, { force = false, keepalive = false } = {}) {
        if (!payload || !payload.lastLessonId) return;
        if (!shouldSaveProgress(lastSavedSnapshot, payload, { force })) return;
        if (saveInFlight && !force && !keepalive) return;

        if (navigator.onLine === false) {
            localStorage.setItem(pendingKey, JSON.stringify(payload));
            setPlayerStatus("Offline — progress queued locally and will sync when online.");
            return;
        }

        saveInFlight = true;
        try {
            progress = await saveLessonProgress(course.id, payload, { keepalive });
            lastSavedSnapshot = {
                lastLessonId: payload.lastLessonId,
                timestamp: Number(payload.timestamp || 0),
            };
            localStorage.removeItem(pendingKey);
            if (!keepalive) {
                setPlayerStatus(`Progress synced (${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})`);
            }
        } catch (_) {
            localStorage.setItem(pendingKey, JSON.stringify(payload));
            if (!keepalive) {
                setPlayerStatus("Connection interrupted — progress cached locally for retry.", true);
            }
        } finally {
            saveInFlight = false;
        }
    }

    const playerController = createLessonPlayerController({
        videoEl,
        onUnavailable: (_lesson, msg) => {
            if (unavailableBanner) unavailableBanner.style.display = "flex";
            if (unavailableMsg) unavailableMsg.textContent = msg;
            if (retryVideoBtn) {
                retryVideoBtn.style.display = "inline-flex";
                retryVideoBtn.textContent = "Retry Video";
                retryVideoBtn.onclick = () => {
                    if (!activeLesson) return;
                    const resumeSec = progress.lastLessonId === activeLesson.id ? Number(progress.timestamp || 0) : 0;
                    playerController.loadLesson(activeLesson, resumeSec);
                };
            }
        },
        onNonVideoLesson: (lesson) => {
            if (unavailableBanner) unavailableBanner.style.display = "flex";
            const type = String(lesson?.type || "article").toLowerCase();
            if (type === "resource" || (lesson?.videoUrl && /\.pdf(\?|$)/i.test(String(lesson.videoUrl).trim()))) {
                const rawUrl = String(lesson?.videoUrl || "").trim();
                const isSafe = /^https?:\/\//i.test(rawUrl) || (rawUrl.startsWith("/") && !rawUrl.startsWith("//"));
                if (unavailableMsg) {
                    unavailableMsg.textContent = `${lesson?.title || "Resource"} — ${lesson?.summary || "Open the downloadable study guide below."}`;
                }
                if (retryVideoBtn) {
                    if (isSafe) {
                        retryVideoBtn.style.display = "inline-flex";
                        retryVideoBtn.textContent = "Open Resource →";
                        retryVideoBtn.onclick = () => window.open(rawUrl, "_blank", "noopener,noreferrer");
                    } else {
                        retryVideoBtn.style.display = "none";
                    }
                }
                setPlayerStatus("Resource ready — mark complete when finished.");
            } else {
                if (unavailableMsg) {
                    unavailableMsg.textContent = `Reading Lesson: ${lesson?.summary || course.description || "Review this lesson summary and mark it complete below."}`;
                }
                if (retryVideoBtn) retryVideoBtn.style.display = "none";
                setPlayerStatus("Reading lesson — click Mark as Completed when finished.");
            }
        },
        onReady: (_lesson, resumedAt) => {
            if (unavailableBanner) unavailableBanner.style.display = "none";
            if (resumedAt > 0) {
                const mins = Math.floor(resumedAt / 60);
                const secs = String(resumedAt % 60).padStart(2, "0");
                setPlayerStatus(`Resumed from ${mins}:${secs}`);
            } else {
                setPlayerStatus("");
            }
        },
    });

    if (retryVideoBtn) {
        retryVideoBtn.onclick = () => {
            if (!activeLesson) return;
            const resumeSec = progress.lastLessonId === activeLesson.id ? Number(progress.timestamp || 0) : 0;
            playerController.loadLesson(activeLesson, resumeSec);
        };
    }

    function updateCompletionUI() {
        const total = allLessons.length;
        const doneCount = (progress.completedLessons || []).length;
        const pct = total > 0 ? Math.min(100, Math.round((doneCount / total) * 100)) : Number(progress.progressPercent || 0);
        if (progressTextEl) progressTextEl.textContent = `${pct}% Completed (${doneCount}/${total} lessons)`;
        if (progressBarEl) progressBarEl.style.width = `${pct}%`;

        if (activeLesson) {
            const idx = allLessons.findIndex((l) => l.id === activeLesson.id);
            if (prevLessonBtn) prevLessonBtn.disabled = idx <= 0;
            if (nextLessonBtn) nextLessonBtn.disabled = idx === -1 || idx >= allLessons.length - 1;
        }

        if (completeBtn && activeLesson) {
            const isDone = (progress.completedLessons || []).includes(activeLesson.id);
            completeBtn.disabled = false;
            completeBtn.textContent = isDone ? "Completed ✓" : "Mark as Completed";
        }
        if (quizBtn && quizHint) {
            const unlocked = total === 0 || doneCount >= total;
            quizBtn.style.opacity = unlocked ? "1" : "0.85";
            quizHint.textContent = unlocked
                ? "All lessons completed — ready for your Final Quiz!"
                : `Complete ${total - doneCount} more lesson(s) to finish curriculum (you may take the quiz anytime).`;
        }
    }

    const pipBtn = document.getElementById("pip-toggle-btn");
    const theaterBtn = document.getElementById("theater-toggle-btn");
    const autoplayToggle = document.getElementById("autoplay-next-toggle");
    const playerLayoutEl = document.querySelector(".player-layout");
    let autoplayTimer = null;

    // Workspace Tabs for Enrolled Students
    const tabsBar = document.getElementById("player-workspace-tabs");
    const tabButtons = Array.from(document.querySelectorAll(".workspace-tab-btn[data-tab-target]"));
    const tabPanels = {
        overview: document.getElementById("panel-overview"),
        notes: document.getElementById("panel-notes"),
        assignments: document.getElementById("panel-assignments"),
        reviews: document.getElementById("panel-reviews"),
    };
    function activateWorkspaceTab(name) {
        tabButtons.forEach((btn) => {
            const active = btn.dataset.tabTarget === name;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-selected", String(active));
        });
        Object.entries(tabPanels).forEach(([key, el]) => {
            if (el) el.hidden = key !== name;
        });
    }
    if (tabsBar && tabButtons.length > 0) {
        tabsBar.hidden = false;
        tabButtons.forEach((btn) => {
            btn.addEventListener("click", () => activateWorkspaceTab(btn.dataset.tabTarget));
        });
        activateWorkspaceTab("overview");
    }

    function toggleTheaterMode() {
        if (!playerLayoutEl || !theaterBtn) return;
        const active = playerLayoutEl.classList.toggle("is-theater");
        theaterBtn.setAttribute("aria-pressed", String(active));
        theaterBtn.textContent = active ? "Exit Theater" : "Theater";
    }
    theaterBtn?.addEventListener("click", toggleTheaterMode);

    if (pipBtn && videoEl && document.pictureInPictureEnabled && typeof videoEl.requestPictureInPicture === "function") {
        pipBtn.hidden = false;
        pipBtn.addEventListener("click", async () => {
            try {
                if (document.pictureInPictureElement) {
                    await document.exitPictureInPicture();
                } else {
                    await videoEl.requestPictureInPicture();
                }
            } catch (_) {
                setPlayerStatus("Picture-in-Picture is unavailable until the video loads.");
            }
        });
    }

    if (autoplayToggle) {
        autoplayToggle.checked = localStorage.getItem("stx_autoplay_next") !== "false";
        autoplayToggle.addEventListener("change", () => {
            localStorage.setItem("stx_autoplay_next", autoplayToggle.checked ? "true" : "false");
            if (!autoplayToggle.checked && autoplayTimer) {
                clearTimeout(autoplayTimer);
                autoplayTimer = null;
            }
        });
    }

    if (speedSelect && videoEl) {
        speedSelect.addEventListener("change", () => {
            videoEl.playbackRate = Number(speedSelect.value || 1);
        });
    }

    if (prevLessonBtn) {
        prevLessonBtn.addEventListener("click", () => {
            if (!activeLesson) return;
            const idx = allLessons.findIndex((l) => l.id === activeLesson.id);
            if (idx > 0) selectLesson(allLessons[idx - 1], 0);
        });
    }

    if (nextLessonBtn) {
        nextLessonBtn.addEventListener("click", () => {
            if (!activeLesson) return;
            const idx = allLessons.findIndex((l) => l.id === activeLesson.id);
            if (idx >= 0 && idx < allLessons.length - 1) selectLesson(allLessons[idx + 1], 0);
        });
    }

    document.addEventListener("keydown", (e) => {
        if (!videoEl || !activeLesson) return;
        const tag = document.activeElement?.tagName;
        if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
        const lowerKey = String(e.key || "").toLowerCase();
        if (e.code === "Space") {
            e.preventDefault();
            if (videoEl.paused) videoEl.play?.();
            else videoEl.pause?.();
        } else if (e.key === "ArrowLeft") {
            videoEl.currentTime = Math.max(0, (videoEl.currentTime || 0) - 10);
        } else if (e.key === "ArrowRight") {
            const maxDur = Number.isFinite(videoEl.duration) ? videoEl.duration : (videoEl.currentTime || 0) + 10;
            videoEl.currentTime = Math.min(maxDur, (videoEl.currentTime || 0) + 10);
        } else if (lowerKey === "m") {
            videoEl.muted = !videoEl.muted;
            setPlayerStatus(videoEl.muted ? "Audio muted" : "Audio unmuted");
        } else if (lowerKey === "t") {
            toggleTheaterMode();
        } else if (lowerKey === "f") {
            if (document.fullscreenElement) document.exitFullscreen?.();
            else videoEl.requestFullscreen?.().catch(() => {});
        }
    });

    function selectLesson(lesson, resumeTimestamp = 0) {
        if (autoplayTimer) {
            clearTimeout(autoplayTimer);
            autoplayTimer = null;
        }
        activeLesson = lesson;
        if (lessonSummaryEl) {
            lessonSummaryEl.textContent = lesson.summary || course.description;
        }
        if (unavailableBanner) unavailableBanner.style.display = "none";
        playerController.loadLesson(lesson, resumeTimestamp);
        renderCurriculum();
        updateCompletionUI();
    }

    function buildCourseLinksHtml(courseObj) {
        const links = [];
        if (typeof courseObj?.syllabusLink === "string" && /^https?:\/\//i.test(courseObj.syllabusLink.trim())) {
            links.push(`<a href="${escapeHtml(courseObj.syllabusLink.trim())}" target="_blank" rel="noopener noreferrer" class="btn-secondary btn-sm btn-rect">View Syllabus</a>`);
        }
        if (typeof courseObj?.googleMeetLink === "string" && /^https?:\/\//i.test(courseObj.googleMeetLink.trim())) {
            links.push(`<a href="${escapeHtml(courseObj.googleMeetLink.trim())}" target="_blank" rel="noopener noreferrer" class="btn-primary btn-sm btn-rect">Join Live Session</a>`);
        }
        if (links.length === 0) return "";
        return `<div style="display:flex; gap:0.6rem; justify-content:center; flex-wrap:wrap; margin-top:0.85rem;">${links.join("")}</div>`;
    }

    function renderCurriculum() {
        if (!modulesEl) return;
        const modules = course.modules || [];
        if (modules.length === 0) {
            modulesEl.innerHTML = `<div style="text-align:center; color:var(--text-muted); padding:1.5rem;"><p style="margin:0;">Curriculum modules will appear here once added by the instructor.</p>${buildCourseLinksHtml(course)}</div>`;
            return;
        }

        modulesEl.innerHTML = "";
        modules.forEach((mod) => {
            const modDiv = document.createElement("div");
            modDiv.className = "module";
            modDiv.innerHTML = `<h3>${escapeHtml(mod.title)}</h3>`;

            (mod.lessons || []).forEach((lesson) => {
                const isDone = (progress.completedLessons || []).includes(lesson.id);
                const isActive = activeLesson && activeLesson.id === lesson.id;
                const lessonEl = document.createElement("div");
                lessonEl.className = `lesson ${isActive ? "active" : ""} ${isDone ? "completed" : ""}`;
                lessonEl.innerHTML = `
                    <span class="check">${isDone ? "✔" : "▶"}</span>
                    <span style="flex:1;">${escapeHtml(lesson.title)}</span>
                    <span style="font-size:0.75rem; color:var(--text-muted);">${escapeHtml(lesson.duration || "")}</span>
                `;
                lessonEl.addEventListener("click", () => {
                    const resumeForLesson = progress.lastLessonId === lesson.id ? Number(progress.timestamp || 0) : 0;
                    selectLesson(lesson, resumeForLesson);
                });
                modDiv.appendChild(lessonEl);
            });

            modulesEl.appendChild(modDiv);
        });
    }

    const initialLesson = allLessons.find((l) => l.id === progress.lastLessonId) || allLessons[0] || null;
    if (initialLesson) {
        const initialTime = progress.lastLessonId === initialLesson.id ? Number(progress.timestamp || 0) : 0;
        selectLesson(initialLesson, initialTime);
    } else {
        renderCurriculum();
        updateCompletionUI();
        if (lessonSummaryEl) {
            lessonSummaryEl.textContent = course.description || "Lessons will appear here once uploaded by the instructor.";
        }
        if (prevLessonBtn) prevLessonBtn.disabled = true;
        if (nextLessonBtn) nextLessonBtn.disabled = true;
        if (completeBtn) completeBtn.disabled = true;
        if (unavailableBanner) {
            unavailableBanner.style.display = "flex";
            if (unavailableMsg) {
                unavailableMsg.textContent = "No video lessons have been published in this course yet.";
            }
            if (retryVideoBtn) retryVideoBtn.style.display = "none";
        }
    }

    if (videoEl) {
        videoEl.addEventListener("timeupdate", () => {
            if (!activeLesson) return;
            const current = Math.floor(videoEl.currentTime || 0);
            persistProgress({ lastLessonId: activeLesson.id, timestamp: current });
        });

        videoEl.addEventListener("pause", () => {
            if (!activeLesson) return;
            const current = Math.floor(videoEl.currentTime || 0);
            persistProgress({ lastLessonId: activeLesson.id, timestamp: current }, { force: true });
        });

        videoEl.addEventListener("ended", () => {
            if (!activeLesson) return;
            const finishedLessonId = activeLesson.id;
            persistProgress({
                completedLessonId: finishedLessonId,
                lastLessonId: finishedLessonId,
                timestamp: 0,
            }, { force: true }).then(() => {
                renderCurriculum();
                updateCompletionUI();
                const idx = allLessons.findIndex((l) => l.id === finishedLessonId);
                if (autoplayToggle?.checked && idx >= 0 && idx < allLessons.length - 1) {
                    const nextItem = allLessons[idx + 1];
                    setPlayerStatus(`Lesson completed! Playing "${nextItem.title}" in 2 seconds...`);
                    autoplayTimer = setTimeout(() => {
                        selectLesson(nextItem, 0);
                        videoEl.play?.().catch(() => {});
                    }, 2000);
                }
            });
        });
    }

    const flushVisibleProgress = ({ keepalive = false } = {}) => {
        if (!activeLesson || !videoEl) return;
        const current = Math.floor(videoEl.currentTime || 0);
        persistProgress({ lastLessonId: activeLesson.id, timestamp: current }, { force: true, keepalive });
    };

    document.addEventListener("visibilitychange", () => {
        if (document.visibilityState === "hidden") {
            flushVisibleProgress({ keepalive: true });
        }
    });

    window.addEventListener("pagehide", () => {
        if (autoplayTimer) {
            clearTimeout(autoplayTimer);
            autoplayTimer = null;
        }
        if (notesAutosaveTimer) {
            clearTimeout(notesAutosaveTimer);
            notesAutosaveTimer = null;
        }
        flushVisibleProgress({ keepalive: true });
        playerController.destroy();
    });

    window.addEventListener("online", () => {
        const queued = localStorage.getItem(pendingKey);
        if (queued) {
            try {
                persistProgress(JSON.parse(queued), { force: true });
            } catch (_) {}
        }
    });

    if (completeBtn) {
        completeBtn.addEventListener("click", async () => {
            if (!activeLesson) return;
            completeBtn.disabled = true;
            try {
                await persistProgress({
                    completedLessonId: activeLesson.id,
                    lastLessonId: activeLesson.id,
                    timestamp: videoEl ? Math.floor(videoEl.currentTime || 0) : 0,
                }, { force: true });
                renderCurriculum();
                updateCompletionUI();
            } catch (err) {
                setPlayerStatus("Could not save completion: " + err.message, true);
            } finally {
                completeBtn.disabled = false;
            }
        });
    }

    // Notes persistence, debounced autosave, timestamp linking & export
    const notesTextarea = document.getElementById("student-notes");
    const saveNotesBtn = document.getElementById("save-notes-btn");
    const notesSyncStatus = document.getElementById("notes-sync-status");
    const pinTimestampBtn = document.getElementById("pin-timestamp-btn");
    const noteChipsEl = document.getElementById("note-timestamp-chips");
    let notesAutosaveTimer = null;
    let lastSavedNotesText = "";

    function setNotesStatus(label, variant = "success") {
        if (!notesSyncStatus) return;
        notesSyncStatus.textContent = label;
        notesSyncStatus.className = `stx-pill stx-pill-${variant}`;
    }

    async function persistNotesContent({ silent = false } = {}) {
        if (!notesTextarea) return;
        const nextText = notesTextarea.value;
        if (silent && nextText === lastSavedNotesText) return;
        if (saveNotesBtn && !silent) saveNotesBtn.disabled = true;
        setNotesStatus("Saving...", "neutral");
        try {
            await saveCourseNotes(course.id, nextText);
            lastSavedNotesText = nextText;
            const hhmm = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            setNotesStatus(`Saved ${hhmm}`, "success");
            if (!silent && saveNotesBtn) {
                saveNotesBtn.textContent = "Saved!";
                setTimeout(() => { saveNotesBtn.textContent = "Save Notes"; }, 1800);
            }
        } catch (err) {
            setNotesStatus("Sync failed", "danger");
            if (!silent) setPlayerStatus("Failed to save notes: " + err.message, true);
        } finally {
            if (saveNotesBtn && !silent) saveNotesBtn.disabled = false;
        }
    }

    function scheduleNotesAutosave() {
        if (!notesTextarea) return;
        setNotesStatus("Unsaved...", "warn");
        if (notesAutosaveTimer) clearTimeout(notesAutosaveTimer);
        notesAutosaveTimer = setTimeout(() => {
            notesAutosaveTimer = null;
            persistNotesContent({ silent: true });
        }, 1500);
    }

    function renderNoteTimestampChips() {
        if (!noteChipsEl || !notesTextarea) return;
        const marks = extractNoteTimestamps(notesTextarea.value);
        noteChipsEl.innerHTML = "";
        marks.forEach(({ tag, seconds }) => {
            const chip = document.createElement("button");
            chip.type = "button";
            chip.className = "note-ts-chip";
            chip.textContent = `▶ ${tag}`;
            chip.title = `Jump video to ${tag}`;
            chip.addEventListener("click", () => {
                if (!videoEl || !videoEl.src) {
                    setPlayerStatus("Open a video lesson first to jump to this timestamp.");
                    return;
                }
                const target = validateResumeTimestamp(seconds, videoEl.duration);
                videoEl.currentTime = target;
                videoEl.play?.().catch(() => {});
                videoEl.scrollIntoView({ behavior: "smooth", block: "center" });
                setPlayerStatus(`Jumped to ${tag}`);
            });
            noteChipsEl.appendChild(chip);
        });
    }

    if (notesTextarea) {
        try {
            notesTextarea.value = await fetchCourseNotes(course.id);
            lastSavedNotesText = notesTextarea.value;
        } catch (_) {}
        renderNoteTimestampChips();
        notesTextarea.addEventListener("input", () => {
            renderNoteTimestampChips();
            scheduleNotesAutosave();
        });
    }

    if (pinTimestampBtn && notesTextarea) {
        pinTimestampBtn.addEventListener("click", () => {
            const tag = `${formatTimestampTag(videoEl ? videoEl.currentTime : 0)} `;
            const existing = notesTextarea.value;
            const prefix = existing && !existing.endsWith("\n") ? "\n" : "";
            notesTextarea.value = `${existing}${prefix}${tag}`;
            notesTextarea.focus();
            notesTextarea.setSelectionRange(notesTextarea.value.length, notesTextarea.value.length);
            renderNoteTimestampChips();
            scheduleNotesAutosave();
        });
    }

    if (saveNotesBtn && notesTextarea) {
        saveNotesBtn.addEventListener("click", () => {
            if (notesAutosaveTimer) {
                clearTimeout(notesAutosaveTimer);
                notesAutosaveTimer = null;
            }
            persistNotesContent({ silent: false });
        });
    }

    if (downloadNotesBtn) {
        downloadNotesBtn.disabled = false;
        downloadNotesBtn.addEventListener("click", () => {
            const lessonSummaries = allLessons.map((l) => `- ${l.title}: ${l.summary || ""}`).join("\n");
            const personal = notesTextarea?.value || "";
            const textContent = `${course.title} — Study Notes\nInstructor: ${course.instructor}\n\nCurriculum Summary:\n${lessonSummaries}\n\nPersonal Notes:\n${personal}\n`;
            const blob = new Blob([textContent], { type: "text/plain;charset=utf-8" });
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `${course.id}-notes.txt`;
            a.click();
            URL.revokeObjectURL(url);
        });
    }

    // Pomodoro Timer
    let pomodoroTimer = null;
    let pomodoroTimeLeft = 25 * 60;
    let pomodoroRunning = false;
    const pomDisplay = document.getElementById("pomodoro-display");
    const pomStart = document.getElementById("pomodoro-start");
    const pomReset = document.getElementById("pomodoro-reset");

    const updatePomDisplay = () => {
        if (!pomDisplay) return;
        const m = Math.floor(pomodoroTimeLeft / 60).toString().padStart(2, "0");
        const s = (pomodoroTimeLeft % 60).toString().padStart(2, "0");
        pomDisplay.textContent = `${m}:${s}`;
    };

    if (pomStart && pomReset) {
        pomStart.addEventListener("click", () => {
            if (pomodoroRunning) {
                clearInterval(pomodoroTimer);
                pomStart.textContent = "Start";
                pomodoroRunning = false;
            } else {
                pomStart.textContent = "Pause";
                pomodoroRunning = true;
                pomodoroTimer = setInterval(() => {
                    if (pomodoroTimeLeft > 0) {
                        pomodoroTimeLeft--;
                        updatePomDisplay();
                    } else {
                        clearInterval(pomodoroTimer);
                        pomStart.textContent = "Start";
                        pomodoroRunning = false;
                        setPlayerStatus("Pomodoro completed! Take a 5 minute break.");
                    }
                }, 1000);
            }
        });
        pomReset.addEventListener("click", () => {
            clearInterval(pomodoroTimer);
            pomodoroRunning = false;
            pomStart.textContent = "Start";
            pomodoroTimeLeft = 25 * 60;
            updatePomDisplay();
        });
    }

    if (isEnrolled) {
        loadPublicReviews();
    }

    // Assignments loading & submission for enrolled students
    const assignmentsSection = document.getElementById("course-assignments-section");
    const assignmentsListEl = document.getElementById("course-assignments-list");
    const assignmentsPillEl = document.getElementById("assignments-count-pill");

    async function loadAssignments() {
        if (!assignmentsSection || !assignmentsListEl || !isEnrolled) return;
        try {
            const res = await apiRequest(`/api/assignments/course/${encodeURIComponent(course.id)}`);
            const items = res.data || [];
            const emptyTabMsg = document.getElementById("assignments-empty-tab-msg");
            const tabBadge = document.getElementById("assignments-tab-count");
            if (items.length === 0) {
                assignmentsSection.style.display = "none";
                if (emptyTabMsg) emptyTabMsg.hidden = false;
                if (tabBadge) tabBadge.hidden = true;
                return;
            }
            if (emptyTabMsg) emptyTabMsg.hidden = true;
            if (tabBadge) {
                tabBadge.textContent = String(items.length);
                tabBadge.hidden = false;
            }
            assignmentsSection.style.display = "block";
            if (assignmentsPillEl) assignmentsPillEl.textContent = `${items.length} Task${items.length === 1 ? "" : "s"}`;
            assignmentsListEl.innerHTML = "";

            items.forEach((assign) => {
                const sub = assign.mySubmission;
                const card = document.createElement("div");
                card.className = "assignment-item-card";
                const statusBadge = sub
                    ? (sub.status === "graded"
                        ? `<span class="stx-pill-success tnum">Graded: ${Number(sub.score || 0)}/${Number(assign.maxScore || 100)}</span>`
                        : '<span class="stx-pill-warn">Submitted (Pending Review)</span>')
                    : '<span class="stx-pill-neutral">Not Submitted</span>';

                card.innerHTML = `
                    <div class="assignment-head">
                        <div>
                            <h4>${escapeHtml(assign.title)}</h4>
                            <p class="assignment-meta tnum">Max Score: ${Number(assign.maxScore || 100)}${assign.dueDate ? ` · Due: ${escapeHtml(assign.dueDate)}` : ""}</p>
                        </div>
                        ${statusBadge}
                    </div>
                    <p class="assignment-instructions">${escapeHtml(assign.instructions)}</p>
                    ${sub?.feedback ? `<p class="assignment-feedback"><strong>Instructor Feedback:</strong> ${escapeHtml(sub.feedback)}</p>` : ""}
                    <form class="assignment-submit-form">
                        <input type="url" class="assignment-url-input" placeholder="Project / GitHub URL (https://...)" value="${escapeHtml(sub?.submissionUrl || "")}">
                        <textarea rows="2" class="assignment-notes-input" placeholder="Short summary or solution notes...">${escapeHtml(sub?.notes || "")}</textarea>
                        <button type="submit" class="btn-primary btn-sm btn-rect">${sub ? "Update Submission" : "Submit Assignment"}</button>
                    </form>
                `;

                const formEl = card.querySelector(".assignment-submit-form");
                const urlInput = card.querySelector(".assignment-url-input");
                const notesInput = card.querySelector(".assignment-notes-input");
                const submitBtn = formEl.querySelector("button[type='submit']");

                formEl.addEventListener("submit", async (e) => {
                    e.preventDefault();
                    submitBtn.disabled = true;
                    try {
                        await apiRequest(`/api/assignments/${encodeURIComponent(assign.id)}/submit`, {
                            method: "POST",
                            body: JSON.stringify({
                                submissionUrl: urlInput.value.trim(),
                                notes: notesInput.value.trim(),
                            }),
                        });
                        setPlayerStatus("Assignment submitted successfully.");
                        loadAssignments();
                    } catch (err) {
                        setPlayerStatus("Assignment submission failed: " + err.message, true);
                    } finally {
                        submitBtn.disabled = false;
                    }
                });

                assignmentsListEl.appendChild(card);
            });
        } catch (_) {}
    }

    loadAssignments();

    if (reviewForm) {
        reviewForm.addEventListener("submit", async (e) => {
            e.preventDefault();
            const submitBtn = reviewForm.querySelector("button[type='submit']");
            const rating = document.getElementById("review-rating").value;
            const comment = document.getElementById("review-comment").value.trim();
            if (!comment) return;
            if (submitBtn) submitBtn.disabled = true;
            try {
                await apiRequest("/api/reviews", {
                    method: "POST",
                    body: JSON.stringify({ courseId: course.id, rating, comment }),
                });
                reviewForm.reset();
                course.reviews = null;
                loadPublicReviews();
                setPlayerStatus("Thank you! Your review has been published.");
            } catch (err) {
                setPlayerStatus("Could not submit review: " + err.message, true);
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });
    }
});
