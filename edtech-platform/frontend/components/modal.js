function ensureModalStyles() {
    if (typeof document === "undefined" || document.getElementById("skilltrix-modal-styles")) return;
    const style = document.createElement("style");
    style.id = "skilltrix-modal-styles";
    style.textContent = `
        .stx-modal-backdrop {
            position: fixed;
            inset: 0;
            z-index: 9998;
            background: rgba(15, 23, 42, 0.62);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 1rem;
        }
        .stx-modal-card {
            width: 100%;
            max-width: 440px;
            background: var(--card-bg, #ffffff);
            color: var(--text-color, #0f172a);
            border: 1px solid var(--border-color, #e2e8f0);
            border-radius: 1rem;
            padding: 1.5rem;
            box-shadow: 0 24px 48px rgba(15, 23, 42, 0.28);
            font-family: Inter, -apple-system, BlinkMacSystemFont, sans-serif;
        }
        .stx-modal-title {
            font-size: 1.125rem;
            font-weight: 700;
            margin: 0 0 0.5rem 0;
        }
        .stx-modal-body {
            font-size: 0.95rem;
            line-height: 1.55;
            color: var(--text-muted, #475569);
            margin: 0 0 1.35rem 0;
            word-break: break-word;
        }
        .stx-modal-actions {
            display: flex;
            justify-content: flex-end;
            gap: 0.75rem;
            flex-wrap: wrap;
        }
        .stx-modal-btn {
            padding: 0.6rem 1.15rem;
            border-radius: 0.5rem;
            font-size: 0.92rem;
            font-weight: 600;
            cursor: pointer;
            border: 1px solid transparent;
        }
        .stx-modal-cancel {
            background: transparent;
            color: var(--text-color, #0f172a);
            border-color: var(--border-color, #cbd5e1);
        }
        .stx-modal-confirm {
            background: var(--primary-color, #4f46e5);
            color: #ffffff;
        }
        .stx-modal-confirm.is-danger {
            background: #e11d48;
        }
        .stx-modal-btn:focus-visible {
            outline: 2px solid #818cf8;
            outline-offset: 2px;
        }
    `;
    (document.head || document.documentElement).appendChild(style);
}

/**
 * Accessible async replacement for browser window.confirm().
 */
export function showConfirmModal({
    title = "Please Confirm",
    message = "Are you sure you want to continue?",
    confirmText = "Confirm",
    cancelText = "Cancel",
    danger = false,
} = {}) {
    if (typeof document === "undefined" || !document.body) {
        return Promise.resolve(false);
    }
    ensureModalStyles();

    const previouslyFocused = document.activeElement;

    return new Promise((resolve) => {
        let settled = false;

        const backdrop = document.createElement("div");
        backdrop.className = "stx-modal-backdrop";
        backdrop.setAttribute("role", "dialog");
        backdrop.setAttribute("aria-modal", "true");

        const card = document.createElement("div");
        card.className = "stx-modal-card";

        const heading = document.createElement("h3");
        heading.className = "stx-modal-title";
        heading.textContent = title;

        const body = document.createElement("p");
        body.className = "stx-modal-body";
        body.textContent = message;

        const actions = document.createElement("div");
        actions.className = "stx-modal-actions";

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "stx-modal-btn stx-modal-cancel";
        cancelBtn.textContent = cancelText;

        const confirmBtn = document.createElement("button");
        confirmBtn.type = "button";
        confirmBtn.className = `stx-modal-btn stx-modal-confirm${danger ? " is-danger" : ""}`;
        confirmBtn.textContent = confirmText;

        const close = (result) => {
            if (settled) return;
            settled = true;
            document.removeEventListener("keydown", onKeyDown);
            if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
            if (previouslyFocused && typeof previouslyFocused.focus === "function") {
                previouslyFocused.focus();
            }
            resolve(result);
        };

        const onKeyDown = (event) => {
            if (event.key === "Escape") {
                close(false);
            }
        };

        cancelBtn.addEventListener("click", () => close(false));
        confirmBtn.addEventListener("click", () => close(true));
        backdrop.addEventListener("click", (event) => {
            if (event.target === backdrop) close(false);
        });
        document.addEventListener("keydown", onKeyDown);

        actions.appendChild(cancelBtn);
        actions.appendChild(confirmBtn);
        card.appendChild(heading);
        card.appendChild(body);
        card.appendChild(actions);
        backdrop.appendChild(card);
        document.body.appendChild(backdrop);

        if (typeof confirmBtn.focus === "function") {
            confirmBtn.focus();
        }
    });
}
