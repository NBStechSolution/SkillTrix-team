import { requireAdminSession, apiRequest, showToast, flashToast, escapeHtml } from "./admin-auth.js";

let lessonSeq = 0;
let questionSeq = 0;
let onBuilderChange = () => {};

function nextLessonPrefix() {
    lessonSeq += 1;
    return `lesson_${lessonSeq}`;
}

function nextQuestionPrefix() {
    questionSeq += 1;
    return `question_${questionSeq}`;
}

function wireCardOrderButtons(listEl, card, labelPrefix) {
    const upBtn = card.querySelector("[data-move='up']");
    const downBtn = card.querySelector("[data-move='down']");
    const toggleBtn = card.querySelector("[data-toggle-body]");
    const bodyEl = card.querySelector(".builder-item-body");

    toggleBtn?.addEventListener("click", () => {
        if (!bodyEl) return;
        const nextHidden = !bodyEl.hidden;
        bodyEl.hidden = nextHidden;
        toggleBtn.setAttribute("aria-expanded", String(!nextHidden));
        toggleBtn.textContent = nextHidden ? "Expand" : "Collapse";
    });

    upBtn?.addEventListener("click", () => {
        const prev = card.previousElementSibling;
        if (prev) {
            listEl.insertBefore(card, prev);
            refreshBuilderLabels(listEl, labelPrefix);
            upBtn.focus();
            onBuilderChange();
        }
    });
    downBtn?.addEventListener("click", () => {
        const next = card.nextElementSibling;
        if (next) {
            listEl.insertBefore(next, card);
            refreshBuilderLabels(listEl, labelPrefix);
            downBtn.focus();
            onBuilderChange();
        }
    });
    card.querySelector("[data-remove]")?.addEventListener("click", () => {
        card.remove();
        refreshBuilderLabels(listEl, labelPrefix);
        onBuilderChange();
    });
}

function refreshBuilderLabels(listEl, prefix) {
    if (!listEl) return;
    Array.from(listEl.children).forEach((card, idx) => {
        const badge = card.querySelector(".builder-badge");
        if (badge) badge.textContent = `${prefix} #${idx + 1}`;
    });
}

function createLessonCard(listEl, initial = {}, { collapsed = false } = {}) {
    const uid = nextLessonPrefix();
    const card = document.createElement("div");
    card.className = "builder-item-card";
    if (initial.id) card.dataset.lessonId = String(initial.id);
    const lessonType = String(initial.type || "video").toLowerCase();

    card.innerHTML = `
        <div class="builder-item-top">
            <div class="builder-item-summary-wrap">
                <span class="stx-pill-brand builder-badge">Lesson</span>
                <span class="builder-item-summary-title">${escapeHtml(initial.title || "Untitled Lesson")}</span>
            </div>
            <div class="builder-item-controls">
                <button type="button" class="btn-secondary btn-sm" data-toggle-body="true" aria-expanded="${String(!collapsed)}">${collapsed ? "Expand" : "Collapse"}</button>
                <button type="button" class="btn-secondary btn-sm" data-move="up" aria-label="Move lesson up">Up</button>
                <button type="button" class="btn-secondary btn-sm" data-move="down" aria-label="Move lesson down">Down</button>
                <button type="button" class="btn-delete" data-remove="true" aria-label="Remove lesson">Remove</button>
            </div>
        </div>
        <div class="builder-item-body" ${collapsed ? "hidden" : ""}>
            <div class="form-row">
                <div class="form-group">
                    <label for="${uid}_mod">Module Group</label>
                    <input id="${uid}_mod" type="text" data-field="moduleTitle" value="${escapeHtml(initial.moduleTitle || "Module 1: Core Curriculum")}" placeholder="Module 1: Core Curriculum">
                </div>
                <div class="form-group">
                    <label for="${uid}_title">Lesson Title</label>
                    <input id="${uid}_title" type="text" data-field="title" value="${escapeHtml(initial.title || "")}" placeholder="e.g. 1.1 Course Introduction">
                </div>
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label for="${uid}_type">Content Type</label>
                    <select id="${uid}_type" data-field="type">
                        <option value="video" ${lessonType === "video" ? "selected" : ""}>Video (MP4 / Stream URL)</option>
                        <option value="article" ${lessonType === "article" ? "selected" : ""}>Reading / Text Lesson</option>
                        <option value="resource" ${lessonType === "resource" ? "selected" : ""}>Downloadable Resource / PDF</option>
                    </select>
                </div>
                <div class="form-group">
                    <label for="${uid}_dur">Duration</label>
                    <input id="${uid}_dur" type="text" data-field="duration" value="${escapeHtml(initial.duration || "")}" placeholder="e.g. 12:30">
                </div>
            </div>
            <div class="form-group">
                <label for="${uid}_url">Video or Resource URL</label>
                <input id="${uid}_url" type="url" data-field="videoUrl" value="${escapeHtml(initial.videoUrl || "")}" placeholder="https://.../lesson1.mp4">
            </div>
            <div class="form-group builder-field-last">
                <label for="${uid}_sum">Lesson Content / Summary</label>
                <input id="${uid}_sum" type="text" data-field="summary" value="${escapeHtml(initial.summary || "")}" placeholder="Key takeaways or reading content (required for Reading lessons)...">
            </div>
        </div>
    `;
    const titleInput = card.querySelector('[data-field="title"]');
    const summaryLabel = card.querySelector(".builder-item-summary-title");
    titleInput?.addEventListener("input", () => {
        if (summaryLabel) summaryLabel.textContent = titleInput.value.trim() || "Untitled Lesson";
        onBuilderChange();
    });
    card.querySelectorAll("input, select").forEach((el) => {
        if (el !== titleInput) el.addEventListener("input", () => onBuilderChange());
        el.addEventListener("change", () => onBuilderChange());
    });
    wireCardOrderButtons(listEl, card, "Lesson");
    listEl.appendChild(card);
    refreshBuilderLabels(listEl, "Lesson");
    onBuilderChange();
    return card;
}

function createQuizQuestionCard(listEl, initial = {}, { collapsed = false } = {}) {
    const uid = nextQuestionPrefix();
    const opts = Array.isArray(initial.options) ? initial.options : [];
    const correctIdx = Number(initial.correctIndex ?? 0);
    const card = document.createElement("div");
    card.className = "builder-item-card";
    if (initial.id) card.dataset.questionId = String(initial.id);
    card.innerHTML = `
        <div class="builder-item-top">
            <div class="builder-item-summary-wrap">
                <span class="stx-pill-brand builder-badge">Question</span>
                <span class="builder-item-summary-title">${escapeHtml(initial.question || "New Question")}</span>
            </div>
            <div class="builder-item-controls">
                <button type="button" class="btn-secondary btn-sm" data-toggle-body="true" aria-expanded="${String(!collapsed)}">${collapsed ? "Expand" : "Collapse"}</button>
                <button type="button" class="btn-secondary btn-sm" data-move="up" aria-label="Move question up">Up</button>
                <button type="button" class="btn-secondary btn-sm" data-move="down" aria-label="Move question down">Down</button>
                <button type="button" class="btn-delete" data-remove="true" aria-label="Remove question">Remove</button>
            </div>
        </div>
        <div class="builder-item-body" ${collapsed ? "hidden" : ""}>
            <div class="form-group">
                <label for="${uid}_q">Question Text</label>
                <input id="${uid}_q" type="text" data-field="question" value="${escapeHtml(initial.question || "")}" placeholder="e.g. What HTTP status indicates resource creation?">
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label for="${uid}_o0">Option A</label>
                    <input id="${uid}_o0" type="text" data-field="opt0" value="${escapeHtml(opts[0] || "")}" placeholder="Option A">
                </div>
                <div class="form-group">
                    <label for="${uid}_o1">Option B</label>
                    <input id="${uid}_o1" type="text" data-field="opt1" value="${escapeHtml(opts[1] || "")}" placeholder="Option B">
                </div>
            </div>
            <div class="form-row">
                <div class="form-group">
                    <label for="${uid}_o2">Option C (Optional)</label>
                    <input id="${uid}_o2" type="text" data-field="opt2" value="${escapeHtml(opts[2] || "")}" placeholder="Option C">
                </div>
                <div class="form-group">
                    <label for="${uid}_o3">Option D (Optional)</label>
                    <input id="${uid}_o3" type="text" data-field="opt3" value="${escapeHtml(opts[3] || "")}" placeholder="Option D">
                </div>
            </div>
            <div class="form-row">
                <div class="form-group builder-field-last">
                    <label for="${uid}_correct">Correct Option</label>
                    <select id="${uid}_correct" data-field="correctIndex">
                        <option value="0" ${correctIdx === 0 ? "selected" : ""}>Option A</option>
                        <option value="1" ${correctIdx === 1 ? "selected" : ""}>Option B</option>
                        <option value="2" ${correctIdx === 2 ? "selected" : ""}>Option C</option>
                        <option value="3" ${correctIdx === 3 ? "selected" : ""}>Option D</option>
                    </select>
                </div>
                <div class="form-group builder-field-last">
                    <label for="${uid}_exp">Explanation (Optional, shown after submit)</label>
                    <input id="${uid}_exp" type="text" data-field="explanation" value="${escapeHtml(initial.explanation || "")}" placeholder="e.g. 201 Created confirms a new resource was stored.">
                </div>
            </div>
        </div>
    `;
    const qInput = card.querySelector('[data-field="question"]');
    const summaryLabel = card.querySelector(".builder-item-summary-title");
    qInput?.addEventListener("input", () => {
        if (summaryLabel) summaryLabel.textContent = qInput.value.trim() || "New Question";
        onBuilderChange();
    });
    card.querySelectorAll("input, select").forEach((el) => {
        if (el !== qInput) el.addEventListener("input", () => onBuilderChange());
        el.addEventListener("change", () => onBuilderChange());
    });
    wireCardOrderButtons(listEl, card, "Question");
    listEl.appendChild(card);
    refreshBuilderLabels(listEl, "Question");
    onBuilderChange();
    return card;
}

function isValidHttpOrRootUrl(val) {
    if (!val || typeof val !== "string") return false;
    const t = val.trim();
    if (!t) return false;
    if (t.startsWith("/") && t.length > 1) return true;
    try {
        const parsed = new URL(t);
        return parsed.protocol === "http:" || parsed.protocol === "https:";
    } catch (_) {
        return false;
    }
}

function collectModulesFromBuilder(lessonsListEl) {
    const cards = Array.from(lessonsListEl?.children || []);
    const groupedModules = [];

    cards.forEach((card, idx) => {
        const title = card.querySelector('[data-field="title"]')?.value.trim();
        if (!title) return;
        const moduleTitle = card.querySelector('[data-field="moduleTitle"]')?.value.trim() || "Module 1: Core Curriculum";
        const type = card.querySelector('[data-field="type"]')?.value.trim() || "video";
        const duration = card.querySelector('[data-field="duration"]')?.value.trim() || "";
        const videoUrl = card.querySelector('[data-field="videoUrl"]')?.value.trim() || "";
        const summary = card.querySelector('[data-field="summary"]')?.value.trim() || "";
        const lessonObj = {
            id: card.dataset.lessonId || `lesson_${Date.now()}_${idx + 1}`,
            title,
            type,
            duration,
            videoUrl,
            summary,
        };

        const lastMod = groupedModules[groupedModules.length - 1];
        if (lastMod && lastMod.title === moduleTitle) {
            lastMod.lessons.push(lessonObj);
        } else {
            groupedModules.push({
                id: `mod_${groupedModules.length + 1}`,
                title: moduleTitle,
                lessons: [lessonObj],
            });
        }
    });

    return groupedModules;
}

function validateCourseBeforeSubmit(payload, { isPublishing }) {
    const errors = [];
    if (!payload.title || payload.title.length < 3) {
        errors.push({ fieldId: "courseTitle", msg: "Course Title must be at least 3 characters." });
    }
    if (Number.isNaN(payload.price) || payload.price < 0) {
        errors.push({ fieldId: "coursePrice", msg: "Price must be 0 (free) or a positive number." });
    }
    if (payload.thumbnailUrl && !isValidHttpOrRootUrl(payload.thumbnailUrl)) {
        errors.push({ fieldId: "courseThumbnailUrl", msg: "Cover Image URL must start with http:// or https://." });
    }

    if (isPublishing) {
        if (!payload.description || payload.description.length < 10) {
            errors.push({ fieldId: "courseDesc", msg: "Course Description must be at least 10 characters to publish." });
        }
        if (/SkillTrix Logo\s+ADMIN/i.test(payload.description || "")) {
            errors.push({ fieldId: "courseDesc", msg: "Course Description contains pasted interface text. Write a real course overview." });
        }
        if (!payload.category) {
            errors.push({ fieldId: "courseCategory", msg: "Select a valid course category." });
        }
        if (!payload.instructor || payload.instructor.length < 2) {
            errors.push({ fieldId: "courseInstructor", msg: "Instructor Name is required to publish." });
        }
        const allLessons = (payload.modules || []).flatMap((m) => m.lessons || []);
        const usable = allLessons.filter((l) => {
            if (!l.title || l.title.length < 2) return false;
            if (l.type === "article") return String(l.summary || "").trim().length >= 10;
            if (l.type === "resource") return isValidHttpOrRootUrl(l.videoUrl) || String(l.summary || "").trim().length >= 10;
            return isValidHttpOrRootUrl(l.videoUrl);
        });
        if (allLessons.length === 0) {
            errors.push({ fieldId: "add-lesson-btn", msg: "Add at least one named lesson before publishing (or save as Draft)." });
        } else if (usable.length === 0) {
            errors.push({ fieldId: "lessons-builder-list", msg: "Add a valid Video URL (or >=10-char summary for Reading lessons) before publishing." });
        }
    }
    return errors;
}

function renderValidationSummary(boxEl, errors) {
    if (!boxEl) return;
    if (!errors || errors.length === 0) {
        boxEl.hidden = true;
        boxEl.innerHTML = "";
        return;
    }
    boxEl.hidden = false;
    boxEl.innerHTML = `
        <h4>Please fix the following before publishing:</h4>
        <ul>
            ${errors.map((e) => `<li>${escapeHtml(e.msg)}</li>`).join("")}
        </ul>
    `;
    boxEl.focus();
}

function collectQuizFromBuilder(quizListEl) {
    const cards = Array.from(quizListEl?.children || []);
    const questions = [];

    cards.forEach((card, idx) => {
        const questionText = card.querySelector('[data-field="question"]')?.value.trim();
        if (!questionText) return;
        const rawOpts = [0, 1, 2, 3].map((i) => card.querySelector(`[data-field="opt${i}"]`)?.value.trim() || "");
        const options = rawOpts.filter(Boolean);
        if (options.length < 2) return;

        const chosenSlot = Number(card.querySelector('[data-field="correctIndex"]')?.value ?? 0);
        let mappedIndex = 0;
        let seenNonEmpty = 0;
        for (let i = 0; i < 4; i += 1) {
            if (!rawOpts[i]) continue;
            if (i === chosenSlot) {
                mappedIndex = seenNonEmpty;
                break;
            }
            seenNonEmpty += 1;
        }

        const explanation = card.querySelector('[data-field="explanation"]')?.value.trim() || "";
        questions.push({
            id: card.dataset.questionId || `q_${idx + 1}`,
            question: questionText,
            options,
            correctIndex: mappedIndex,
            ...(explanation ? { explanation: explanation.slice(0, 500) } : {}),
        });
    });

    return questions;
}

document.addEventListener("DOMContentLoaded", async () => {
    const adminUser = await requireAdminSession();
    if (!adminUser) return;

    const form = document.getElementById("addCourseForm");
    if (!form) return;

    const params = new URLSearchParams(window.location.search);
    const editId = params.get("edit");
    const heading = document.getElementById("course-form-heading");
    const publishBtn = document.getElementById("publish-course-btn") || form.querySelector(".btn-submit");
    const saveDraftBtn = document.getElementById("save-draft-btn");
    const statusSelect = document.getElementById("courseStatus");
    const validationBox = document.getElementById("course-validation-summary");
    const lessonsList = document.getElementById("lessons-builder-list");
    const quizList = document.getElementById("quiz-builder-list");
    const thumbInput = document.getElementById("courseThumbnailUrl");
    const thumbPreviewImg = document.getElementById("courseThumbnailPreviewImg");
    const thumbPreviewFallback = document.getElementById("courseThumbnailPreviewFallback");

    // 4-Step Wizard State
    const wizardPanels = Array.from(document.querySelectorAll(".wizard-panel[data-wizard-step]"));
    const wizardTabs = Array.from(document.querySelectorAll(".wizard-step-tab[data-step-target]"));
    const wizardPrevBtn = document.getElementById("wizard-prev-btn");
    const wizardNextBtn = document.getElementById("wizard-next-btn");
    const wizardStepStatus = document.getElementById("wizard-step-status");
    let currentStep = 1;
    const totalSteps = wizardPanels.length || 4;

    function resolveStepForField(fieldId) {
        if (!fieldId) return 1;
        const targetEl = document.getElementById(fieldId);
        const panel = targetEl?.closest?.(".wizard-panel[data-wizard-step]");
        return panel ? Number(panel.dataset.wizardStep) : 1;
    }

    function goToStep(stepNum, { focusPanel = false } = {}) {
        const clamped = Math.max(1, Math.min(totalSteps, Number(stepNum) || 1));
        currentStep = clamped;
        wizardPanels.forEach((panel) => {
            const matches = Number(panel.dataset.wizardStep) === clamped;
            panel.hidden = !matches;
        });
        wizardTabs.forEach((tab) => {
            const target = Number(tab.dataset.stepTarget);
            const active = target === clamped;
            tab.classList.toggle("is-active", active);
            if (active) tab.setAttribute("aria-current", "step");
            else tab.removeAttribute("aria-current");
        });
        if (wizardPrevBtn) wizardPrevBtn.hidden = clamped <= 1;
        if (wizardNextBtn) wizardNextBtn.hidden = clamped >= totalSteps;
        if (publishBtn) publishBtn.hidden = clamped < totalSteps;
        if (wizardStepStatus) wizardStepStatus.textContent = `Step ${clamped} of ${totalSteps}`;
        if (focusPanel) {
            const activeHeading = document.getElementById(`step-heading-${clamped}`);
            activeHeading?.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
        syncWizardPreviewAndChecklist();
    }

    function countUsableLessons() {
        const mods = collectModulesFromBuilder(lessonsList);
        const all = mods.flatMap((m) => m.lessons || []);
        const usable = all.filter((l) => {
            if (!l.title || l.title.length < 2) return false;
            if (l.type === "article") return String(l.summary || "").trim().length >= 10;
            if (l.type === "resource") return isValidHttpOrRootUrl(l.videoUrl) || String(l.summary || "").trim().length >= 10;
            return isValidHttpOrRootUrl(l.videoUrl);
        });
        return { total: all.length, usable: usable.length };
    }

    function syncWizardPreviewAndChecklist() {
        const titleVal = document.getElementById("courseTitle")?.value.trim() || "";
        const descVal = document.getElementById("courseDesc")?.value.trim() || "";
        const catVal = document.getElementById("courseCategory")?.value || "Web Dev";
        const instructorVal = document.getElementById("courseInstructor")?.value.trim() || "";
        const priceRaw = document.getElementById("coursePrice")?.value;
        const priceNum = priceRaw === "" ? 0 : Number(priceRaw);
        const themeVal = document.getElementById("courseTheme")?.value || "bg-indigo";
        const thumbVal = thumbInput?.value.trim() || "";
        const { total: totalLessons, usable: usableLessons } = countUsableLessons();
        const quizCount = collectQuizFromBuilder(quizList).length;

        const descCountEl = document.getElementById("courseDescCount");
        if (descCountEl) descCountEl.textContent = `${descVal.length} chars`;

        const pillEl = document.getElementById("curriculum-count-pill");
        if (pillEl) {
            pillEl.textContent = `${totalLessons} lesson${totalLessons === 1 ? "" : "s"} · ${usableLessons} usable`;
            pillEl.className = `stx-pill tnum ${usableLessons > 0 ? "stx-pill-success" : "stx-pill-warn"}`;
        }

        const pThumb = document.getElementById("preview-card-thumb");
        const pImg = document.getElementById("preview-card-img");
        const pCat = document.getElementById("preview-card-cat");
        const pTitle = document.getElementById("preview-card-title");
        const pDesc = document.getElementById("preview-card-desc");
        const pInst = document.getElementById("preview-card-instructor");
        const pPrice = document.getElementById("preview-card-price");
        const pStatus = document.getElementById("preview-card-status");

        if (pThumb) pThumb.className = `wizard-preview-thumb ${themeVal}`;
        if (pImg) {
            if (thumbVal && /^https?:\/\//i.test(thumbVal)) {
                pImg.src = thumbVal;
                pImg.hidden = false;
            } else {
                pImg.removeAttribute("src");
                pImg.hidden = true;
            }
        }
        if (pCat) pCat.textContent = catVal;
        if (pTitle) pTitle.textContent = titleVal || "Course Title";
        if (pDesc) pDesc.textContent = descVal || "Your course overview will appear here in the student catalog.";
        if (pInst) pInst.textContent = instructorVal || "Instructor";
        if (pPrice) pPrice.textContent = (!Number.isNaN(priceNum) && priceNum > 0) ? `₹${priceNum.toLocaleString("en-IN")}` : "Free";
        if (pStatus) {
            pStatus.textContent = usableLessons > 0 ? `${usableLessons} ready lesson${usableLessons === 1 ? "" : "s"}` : "Curriculum Pending";
            pStatus.className = `stx-pill ${usableLessons > 0 ? "stx-pill-success" : "stx-pill-warn"}`;
        }

        const checks = [
            { ok: titleVal.length >= 3, label: "Course title (3+ chars)" },
            { ok: descVal.length >= 10 && !/SkillTrix Logo\s+ADMIN/i.test(descVal), label: "Valid description (10+ chars)" },
            { ok: instructorVal.length >= 2, label: "Instructor name provided" },
            { ok: !Number.isNaN(priceNum) && priceNum >= 0, label: "Non-negative price" },
            { ok: usableLessons >= 1, label: "At least 1 usable lesson" },
            { ok: true, label: quizCount > 0 ? `Final quiz ready (${quizCount} Q)` : "Final quiz optional (0 Q yet)" },
        ];
        const checklistEl = document.getElementById("wizard-readiness-list");
        if (checklistEl) {
            checklistEl.innerHTML = checks.map((c) => `<li class="${c.ok ? "is-ok" : "is-missing"}">${c.ok ? "✓" : "○"} ${escapeHtml(c.label)}</li>`).join("");
        }

        const stepDone = {
            1: titleVal.length >= 3 && descVal.length >= 10 && instructorVal.length >= 2,
            2: !Number.isNaN(priceNum) && priceNum >= 0,
            3: usableLessons >= 1,
            4: quizCount > 0,
        };
        wizardTabs.forEach((tab) => {
            const num = Number(tab.dataset.stepTarget);
            tab.classList.toggle("is-complete", Boolean(stepDone[num]));
        });
    }

    onBuilderChange = syncWizardPreviewAndChecklist;

    wizardTabs.forEach((tab) => {
        tab.addEventListener("click", () => goToStep(Number(tab.dataset.stepTarget)));
    });
    wizardPrevBtn?.addEventListener("click", () => goToStep(currentStep - 1, { focusPanel: true }));
    wizardNextBtn?.addEventListener("click", () => goToStep(currentStep + 1, { focusPanel: true }));

    ["courseTitle", "courseDesc", "courseCategory", "coursePrice", "courseInstructor", "courseTheme", "courseStatus", "courseThumbnailUrl"].forEach((id) => {
        const el = document.getElementById(id);
        el?.addEventListener("input", syncWizardPreviewAndChecklist);
        el?.addEventListener("change", syncWizardPreviewAndChecklist);
    });

    function updateThumbPreview() {
        const val = thumbInput?.value.trim() || "";
        if (val && /^https?:\/\//i.test(val)) {
            thumbPreviewImg.src = val;
            thumbPreviewImg.style.display = "block";
            thumbPreviewFallback.style.display = "none";
        } else {
            thumbPreviewImg.removeAttribute("src");
            thumbPreviewImg.style.display = "none";
            thumbPreviewFallback.style.display = "block";
        }
    }

    if (thumbInput && thumbPreviewImg) {
        thumbInput.addEventListener("input", updateThumbPreview);
        thumbPreviewImg.addEventListener("error", () => {
            thumbPreviewImg.style.display = "none";
            thumbPreviewFallback.textContent = "Preview image failed to load; SVG fallback will be used.";
            thumbPreviewFallback.style.display = "block";
        });
    }

    document.getElementById("add-lesson-btn")?.addEventListener("click", () => {
        createLessonCard(lessonsList);
    });
    document.getElementById("add-quiz-question-btn")?.addEventListener("click", () => {
        createQuizQuestionCard(quizList);
    });

    if (editId) {
        if (heading) heading.textContent = "Edit Course";
        if (publishBtn) publishBtn.textContent = "Update Course";
        try {
            const res = await apiRequest(`/api/courses/${encodeURIComponent(editId)}`);
            const c = res.data;
            document.getElementById("courseTitle").value = c.title || "";
            document.getElementById("courseDesc").value = c.description || "";
            const catSelect = document.getElementById("courseCategory");
            if (catSelect) {
                const matchOpt = Array.from(catSelect.options).find((o) => o.value === c.category);
                if (!matchOpt && c.category) {
                    const customOpt = document.createElement("option");
                    customOpt.value = c.category;
                    customOpt.textContent = c.category;
                    catSelect.appendChild(customOpt);
                }
                catSelect.value = c.category || "Web Dev";
            }
            document.getElementById("coursePrice").value = c.price ?? 0;
            document.getElementById("courseInstructor").value = c.instructor || "";
            const themeSelect = document.getElementById("courseTheme");
            if (themeSelect) themeSelect.value = c.theme || "bg-indigo";
            if (statusSelect) statusSelect.value = c.status === "Draft" ? "Draft" : "Published";
            if (thumbInput) {
                thumbInput.value = c.thumbnailUrl || "";
                updateThumbPreview();
            }

            let loadedLessons = 0;
            (c.modules || []).forEach((mod) => {
                (mod.lessons || []).forEach((lesson, lIdx) => {
                    createLessonCard(lessonsList, {
                        id: lesson.id,
                        type: lesson.type || "video",
                        moduleTitle: mod.title || "Module 1: Core Curriculum",
                        title: lesson.title || "",
                        duration: lesson.duration || "",
                        videoUrl: lesson.videoUrl || "",
                        summary: lesson.summary || "",
                    }, { collapsed: loadedLessons >= 2 || lIdx >= 2 });
                    loadedLessons += 1;
                });
            });
            if (loadedLessons === 0) createLessonCard(lessonsList);

            try {
                const quizRes = await apiRequest(`/api/quizzes/${encodeURIComponent(editId)}/admin`);
                const qData = quizRes.data;
                if (qData) {
                    const qTitleEl = document.getElementById("quizTitle");
                    const qPassEl = document.getElementById("quizPassingScore");
                    if (qTitleEl && qData.title) qTitleEl.value = qData.title;
                    if (qPassEl && qData.passingScore !== undefined) qPassEl.value = qData.passingScore;
                    if (Array.isArray(qData.questions) && qData.questions.length > 0) {
                        qData.questions.forEach((q, qIdx) => createQuizQuestionCard(quizList, q, { collapsed: qIdx >= 2 }));
                    } else {
                        createQuizQuestionCard(quizList);
                    }
                }
            } catch (_) {
                createQuizQuestionCard(quizList);
            }
        } catch (err) {
            showToast("Could not load course for editing: " + err.message, { type: "error" });
            createLessonCard(lessonsList);
            createQuizQuestionCard(quizList);
        }
    } else {
        createLessonCard(lessonsList);
        createQuizQuestionCard(quizList);
    }

    goToStep(1);

    async function handleCourseSave(forcedStatus = null) {
        const selectedStatus = forcedStatus || statusSelect?.value || "Published";
        const isPublishing = selectedStatus.toLowerCase() === "published";
        if (forcedStatus && statusSelect) {
            statusSelect.value = forcedStatus;
        }

        const desc = document.getElementById("courseDesc").value.trim();
        const modules = collectModulesFromBuilder(lessonsList);
        const priceRaw = document.getElementById("coursePrice").value;

        const payload = {
            title: document.getElementById("courseTitle").value.trim(),
            description: desc,
            category: document.getElementById("courseCategory").value,
            price: priceRaw === "" ? 0 : Number(priceRaw),
            instructor: document.getElementById("courseInstructor").value.trim(),
            theme: document.getElementById("courseTheme").value,
            status: selectedStatus,
            thumbnailUrl: thumbInput?.value.trim() || "",
            modules,
        };

        const clientErrors = validateCourseBeforeSubmit(payload, { isPublishing });
        if (clientErrors.length > 0) {
            goToStep(resolveStepForField(clientErrors[0].fieldId));
            renderValidationSummary(validationBox, clientErrors);
            showToast(clientErrors[0].msg, { type: "error" });
            return;
        }
        renderValidationSummary(validationBox, []);

        if (publishBtn) publishBtn.disabled = true;
        if (saveDraftBtn) saveDraftBtn.disabled = true;

        try {
            let savedCourseId = editId;
            if (editId) {
                await apiRequest(`/api/courses/${encodeURIComponent(editId)}`, {
                    method: "PUT",
                    body: JSON.stringify(payload),
                });
            } else {
                const res = await apiRequest("/api/courses", {
                    method: "POST",
                    body: JSON.stringify(payload),
                });
                savedCourseId = res.id;
            }

            const quizQuestions = collectQuizFromBuilder(quizList);
            if (savedCourseId && quizQuestions.length > 0) {
                const quizTitle = document.getElementById("quizTitle")?.value.trim() || `${payload.title} Final Quiz`;
                const passingScore = Math.max(10, Math.min(100, Number(document.getElementById("quizPassingScore")?.value || 40)));
                await apiRequest(`/api/quizzes/${encodeURIComponent(savedCourseId)}`, {
                    method: "PUT",
                    body: JSON.stringify({
                        title: quizTitle,
                        passingScore,
                        questions: quizQuestions,
                    }),
                });
            }

            const msg = selectedStatus === "Draft"
                ? "Course draft saved safely!"
                : (editId ? "Course updated successfully!" : "Course published successfully!");
            flashToast(msg, "success");
            showToast(msg, { type: "success" });
            setTimeout(() => { window.location.href = "manage-courses.html"; }, 900);
        } catch (err) {
            const backendErrs = Array.isArray(err?.payload?.validationErrors)
                ? err.payload.validationErrors.map((msg) => ({ msg }))
                : [{ msg: err.message }];
            renderValidationSummary(validationBox, backendErrs);
            showToast("Failed to save course: " + err.message, { type: "error" });
            if (publishBtn) publishBtn.disabled = false;
            if (saveDraftBtn) saveDraftBtn.disabled = false;
        }
    }

    form.addEventListener("submit", (e) => {
        e.preventDefault();
        handleCourseSave(null);
    });

    saveDraftBtn?.addEventListener("click", () => {
        handleCourseSave("Draft");
    });
});
