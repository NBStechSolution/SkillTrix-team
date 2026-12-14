/**
 * Pure, testable helpers for lesson playback, timestamp validation, and progress deduplication.
 */

export function validateResumeTimestamp(savedTimestamp, duration) {
    const t = Number(savedTimestamp);
    if (!Number.isFinite(t) || t <= 0) return 0;

    const d = Number(duration);
    if (Number.isFinite(d) && d > 0) {
        if (t >= d) return 0;
        return Math.min(Math.floor(t), Math.max(0, Math.floor(d - 1)));
    }
    return Math.floor(t);
}

export function shouldSaveProgress(lastSaved, nextPayload, { force = false, minDeltaSeconds = 5 } = {}) {
    if (!nextPayload || !nextPayload.lastLessonId) return false;
    if (nextPayload.completedLessonId) return true;
    if (force) {
        return (
            !lastSaved ||
            lastSaved.lastLessonId !== nextPayload.lastLessonId ||
            Number(lastSaved.timestamp || 0) !== Number(nextPayload.timestamp || 0)
        );
    }
    if (!lastSaved || lastSaved.lastLessonId !== nextPayload.lastLessonId) {
        return Number(nextPayload.timestamp || 0) > 0;
    }
    return Math.abs(Number(nextPayload.timestamp || 0) - Number(lastSaved.timestamp || 0)) >= minDeltaSeconds;
}

/**
 * Attaches metadata-safe lesson loading & timestamp restoration onto an HTML5 video element
 * (or compatible EventTarget mock) while guarding against rapid lesson switching.
 */
export function createLessonPlayerController({
    videoEl,
    onUnavailable,
    onReady,
    onNonVideoLesson,
}) {
    let activeToken = 0;
    let activeLesson = null;
    let cleanupListeners = () => {};

    function clearVideoElement() {
        if (!videoEl) return;
        try {
            videoEl.pause?.();
            videoEl.removeAttribute?.("src");
            videoEl.load?.();
        } catch (_) {}
    }

    function loadLesson(lesson, savedTimestamp = 0) {
        activeToken += 1;
        const token = activeToken;
        activeLesson = lesson || null;
        cleanupListeners();

        const lessonType = String(lesson?.type || "video").toLowerCase();
        const isResourceUrl = typeof lesson?.videoUrl === "string" && /\.pdf(\?|$)/i.test(lesson.videoUrl.trim());
        if (lesson && (lessonType === "article" || lessonType === "resource" || (isResourceUrl && typeof onNonVideoLesson === "function"))) {
            clearVideoElement();
            if (typeof onNonVideoLesson === "function") {
                onNonVideoLesson(lesson);
                return { token, attached: false, mode: lessonType === "video" ? "resource" : lessonType };
            }
        }

        if (!videoEl || !lesson || !lesson.videoUrl) {
            clearVideoElement();
            onUnavailable?.(lesson, "Video source is not available for this lesson.");
            return { token, attached: false };
        }

        const applyResume = () => {
            if (token !== activeToken) return false;
            const duration = videoEl.duration;
            const targetTime = validateResumeTimestamp(savedTimestamp, duration);
            if (targetTime > 0) {
                try {
                    videoEl.currentTime = targetTime;
                } catch (_) {}
            }
            onReady?.(lesson, targetTime);
            return true;
        };

        const handleMetadata = () => applyResume();
        const handleError = () => {
            if (token !== activeToken) return;
            onUnavailable?.(lesson, "Unable to load lesson video. Please check your connection or retry.");
        };

        videoEl.addEventListener("loadedmetadata", handleMetadata);
        videoEl.addEventListener("error", handleError);
        cleanupListeners = () => {
            videoEl.removeEventListener("loadedmetadata", handleMetadata);
            videoEl.removeEventListener("error", handleError);
        };

        videoEl.src = lesson.videoUrl;
        videoEl.load?.();

        if (Number(videoEl.readyState || 0) >= 1) {
            applyResume();
        }

        return { token, attached: true };
    }

    function destroy() {
        activeToken += 1;
        cleanupListeners();
        cleanupListeners = () => {};
    }

    return {
        loadLesson,
        destroy,
        getActiveLesson: () => activeLesson,
        getActiveToken: () => activeToken,
    };
}
