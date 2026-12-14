import { apiRequest, escapeHtml, requireAuth, logoutUser, getIdToken, getApiBaseUrl } from "../../frontend/scripts/api.js";
import { showToast, flashToast } from "../../frontend/components/toast.js";
import { showConfirmModal } from "../../frontend/components/modal.js";

export function initAdminDrawer() {
    const sidebar = document.querySelector(".admin-sidebar");
    const toggleBtn = document.getElementById("admin-menu-toggle");
    const backdrop = document.querySelector(".admin-drawer-backdrop");
    const closeBtn = document.getElementById("admin-drawer-close");

    if (!sidebar || !toggleBtn || sidebar.dataset.drawerBound === "true") {
        return;
    }
    sidebar.dataset.drawerBound = "true";

    const setDrawerState = (open) => {
        sidebar.classList.toggle("is-open", open);
        if (backdrop) {
            backdrop.classList.toggle("is-open", open);
        }
        document.body.classList.toggle("admin-drawer-open", open);
        toggleBtn.setAttribute("aria-expanded", open ? "true" : "false");

        if (open) {
            const firstTarget = closeBtn || sidebar.querySelector(".admin-link");
            if (firstTarget && typeof firstTarget.focus === "function") {
                firstTarget.focus();
            }
        } else if (document.activeElement && sidebar.contains(document.activeElement)) {
            toggleBtn.focus();
        }
    };

    toggleBtn.addEventListener("click", () => {
        const nextOpen = !sidebar.classList.contains("is-open");
        setDrawerState(nextOpen);
    });

    if (closeBtn) {
        closeBtn.addEventListener("click", () => setDrawerState(false));
    }

    if (backdrop) {
        backdrop.addEventListener("click", () => setDrawerState(false));
    }

    sidebar.querySelectorAll(".admin-nav a").forEach((link) => {
        link.addEventListener("click", () => {
            if (window.innerWidth <= 900) {
                setDrawerState(false);
            }
        });
    });

    document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && sidebar.classList.contains("is-open")) {
            setDrawerState(false);
        }
    });
}

export function initAdminResponsiveTables() {
    document.querySelectorAll(".table-wrap table").forEach((table) => {
        if (table.dataset.stxTableObserved === "true") return;
        table.dataset.stxTableObserved = "true";

        const applyLabels = () => {
            const headers = Array.from(table.querySelectorAll("thead th")).map((th) => th.textContent.trim());
            if (headers.length === 0) return;
            table.querySelectorAll("tbody tr").forEach((tr) => {
                const cells = Array.from(tr.children);
                cells.forEach((cell, idx) => {
                    if (cell.tagName === "TD" && cell.colSpan === 1 && headers[idx]) {
                        cell.setAttribute("data-label", headers[idx]);
                    }
                });
            });
        };

        applyLabels();
        const tbody = table.querySelector("tbody");
        if (tbody && typeof MutationObserver !== "undefined") {
            const observer = new MutationObserver(() => applyLabels());
            observer.observe(tbody, { childList: true });
        }
    });
}

export async function requireAdminSession() {
    initAdminDrawer();
    initAdminResponsiveTables();

    const user = await requireAuth({
        requireAdmin: true,
        loginUrl: "../frontend/public/login.html",
    });
    if (!user) return null;

    document.querySelectorAll('[data-admin-logout]').forEach((btn) => {
        btn.addEventListener("click", (e) => {
            e.preventDefault();
            logoutUser("../frontend/public/index.html");
        });
    });

    return user;
}

export async function unlockCertificateAction(certificateId, onSuccess) {
    await apiRequest(`/api/certificates/${encodeURIComponent(certificateId)}/unlock`, {
        method: "POST",
    });
    if (typeof onSuccess === "function") await onSuccess();
}

export async function downloadCertificateAdmin(certificateId) {
    const token = await getIdToken();
    const resp = await fetch(
        `${getApiBaseUrl()}/api/certificates/${encodeURIComponent(certificateId)}/download`,
        { headers: { Authorization: `Bearer ${token}` } }
    );
    if (!resp.ok) throw new Error("Failed to download PDF");
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${certificateId}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
}

export { apiRequest, escapeHtml, showToast, flashToast, showConfirmModal };
