const FLASH_KEY = "skilltrix_flash_toast";

const TYPE_STYLES = {
    info: { bg: "#EEF2FF", border: "#C7D2FE", text: "#3730A3", icon: "ℹ" },
    success: { bg: "#ECFDF5", border: "#A7F3D0", text: "#065F46", icon: "✓" },
    warning: { bg: "#FFFBEB", border: "#FDE68A", text: "#92400E", icon: "!" },
    error: { bg: "#FEF2F2", border: "#FECACA", text: "#991B1B", icon: "✕" },
};

function ensureToastStyles() {
    if (typeof document === "undefined" || document.getElementById("skilltrix-toast-styles")) return;
    const style = document.createElement("style");
    style.id = "skilltrix-toast-styles";
    style.textContent = `
        #skilltrix-toast-region {
            position: fixed;
            bottom: 1.25rem;
            right: 1.25rem;
            z-index: 9999;
            display: flex;
            flex-direction: column;
            gap: 0.65rem;
            max-width: min(400px, calc(100vw - 2rem));
            pointer-events: none;
        }
        .skilltrix-toast {
            pointer-events: auto;
            display: flex;
            align-items: flex-start;
            gap: 0.65rem;
            padding: 0.85rem 1rem;
            border-radius: 0.75rem;
            border: 1px solid transparent;
            box-shadow: 0 12px 28px rgba(15, 23, 42, 0.16);
            font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif;
            font-size: 0.92rem;
            line-height: 1.4;
            animation: stx-toast-in 0.2s ease-out;
        }
        .skilltrix-toast-badge {
            flex-shrink: 0;
            width: 1.35rem;
            height: 1.35rem;
            border-radius: 999px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            font-size: 0.75rem;
            font-weight: 700;
            background: rgba(255, 255, 255, 0.7);
        }
        .skilltrix-toast-msg {
            flex: 1;
            word-break: break-word;
        }
        .skilltrix-toast-close {
            background: none;
            border: none;
            color: inherit;
            cursor: pointer;
            font-size: 1.1rem;
            line-height: 1;
            opacity: 0.7;
            padding: 0 0.2rem;
        }
        .skilltrix-toast-close:hover { opacity: 1; }
        @keyframes stx-toast-in {
            from { opacity: 0; transform: translateY(8px); }
            to { opacity: 1; transform: translateY(0); }
        }
        @media (max-width: 600px) {
            #skilltrix-toast-region {
                left: 1rem;
                right: 1rem;
                bottom: 1rem;
                max-width: none;
            }
        }
    `;
    (document.head || document.documentElement).appendChild(style);
}

function getToastRegion() {
    let region = document.getElementById("skilltrix-toast-region");
    if (!region) {
        region = document.createElement("div");
        region.id = "skilltrix-toast-region";
        region.setAttribute("role", "status");
        region.setAttribute("aria-live", "polite");
        document.body.appendChild(region);
    }
    return region;
}

/**
 * Displays a non-blocking, XSS-safe toast notification.
 */
export function showToast(message, { type = "info", duration = 4200 } = {}) {
    if (typeof document === "undefined" || !document.body) return null;
    ensureToastStyles();
    const palette = TYPE_STYLES[type] || TYPE_STYLES.info;
    const region = getToastRegion();

    const toast = document.createElement("div");
    toast.className = `skilltrix-toast skilltrix-toast-${type}`;
    toast.style.backgroundColor = palette.bg;
    toast.style.borderColor = palette.border;
    toast.style.color = palette.text;

    const badge = document.createElement("span");
    badge.className = "skilltrix-toast-badge";
    badge.textContent = palette.icon;

    const text = document.createElement("span");
    text.className = "skilltrix-toast-msg";
    text.textContent = String(message ?? "");

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "skilltrix-toast-close";
    closeBtn.setAttribute("aria-label", "Dismiss notification");
    closeBtn.textContent = "×";

    let timerId = null;
    const dismiss = () => {
        if (timerId) {
            clearTimeout(timerId);
            timerId = null;
        }
        if (toast.parentNode) toast.parentNode.removeChild(toast);
    };

    closeBtn.addEventListener("click", dismiss);
    toast.appendChild(badge);
    toast.appendChild(text);
    toast.appendChild(closeBtn);
    region.appendChild(toast);

    if (Number(duration) > 0) {
        timerId = setTimeout(dismiss, Number(duration));
    }

    return toast;
}

/**
 * Stores a toast message across a single page navigation redirect.
 */
export function flashToast(message, type = "info") {
    try {
        if (typeof sessionStorage !== "undefined") {
            sessionStorage.setItem(FLASH_KEY, JSON.stringify({ message: String(message || ""), type }));
        }
    } catch (_) {}
}

/**
 * Renders and clears any pending cross-page flash toast.
 */
export function consumeFlashToast() {
    try {
        if (typeof sessionStorage === "undefined") return false;
        const raw = sessionStorage.getItem(FLASH_KEY);
        if (!raw) return false;
        sessionStorage.removeItem(FLASH_KEY);
        const parsed = JSON.parse(raw);
        if (parsed?.message) {
            showToast(parsed.message, { type: parsed.type || "info" });
            return true;
        }
    } catch (_) {}
    return false;
}

if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", () => consumeFlashToast(), { once: true });
    } else {
        consumeFlashToast();
    }
}
