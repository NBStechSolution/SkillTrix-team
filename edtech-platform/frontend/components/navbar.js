import { getCachedUser, logoutUser, waitForAuthUser } from "../scripts/api.js";

function ensureMobileNavigation(navbar) {
    const navLinks = navbar.querySelector(".nav-links");
    const navActions = navbar.querySelector(".nav-actions");
    if (!navLinks || !navActions) return;
    if (navbar.querySelector(".mobile-menu-btn")) return;

    const menuBtn = document.createElement("button");
    menuBtn.type = "button";
    menuBtn.className = "mobile-menu-btn";
    menuBtn.setAttribute("aria-label", "Open navigation menu");
    menuBtn.setAttribute("aria-expanded", "false");
    menuBtn.innerHTML = '<svg class="stx-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>';
    navActions.appendChild(menuBtn);

    const backdrop = document.createElement("div");
    backdrop.className = "mobile-nav-backdrop";

    const drawer = document.createElement("div");
    drawer.className = "mobile-nav-drawer";
    drawer.setAttribute("role", "dialog");
    drawer.setAttribute("aria-modal", "true");
    drawer.setAttribute("aria-label", "Mobile navigation");

    const closeRow = document.createElement("div");
    closeRow.className = "mobile-drawer-header";
    closeRow.innerHTML = `<strong class="mobile-drawer-title">Menu</strong>`;

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "theme-btn";
    closeBtn.setAttribute("aria-label", "Close navigation menu");
    closeBtn.innerHTML = '<svg class="stx-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
    closeRow.appendChild(closeBtn);
    drawer.appendChild(closeRow);

    const listClone = navLinks.cloneNode(true);
    listClone.className = "mobile-drawer-links";
    drawer.appendChild(listClone);

    const actionsWrap = document.createElement("div");
    actionsWrap.className = "mobile-drawer-actions";
    navActions.querySelectorAll("a").forEach((anchor) => {
        const clone = anchor.cloneNode(true);
        actionsWrap.appendChild(clone);
    });
    drawer.appendChild(actionsWrap);

    document.body.appendChild(backdrop);
    document.body.appendChild(drawer);

    function setOpen(open) {
        drawer.classList.toggle("open", open);
        backdrop.classList.toggle("open", open);
        document.body.classList.toggle("nav-drawer-open", open);
        menuBtn.setAttribute("aria-expanded", String(open));
        if (open) {
            closeBtn.focus();
        } else {
            menuBtn.focus();
        }
    }

    menuBtn.addEventListener("click", () => setOpen(true));
    closeBtn.addEventListener("click", () => setOpen(false));
    backdrop.addEventListener("click", () => setOpen(false));
    drawer.querySelectorAll("a").forEach((a) => {
        a.addEventListener("click", () => setOpen(false));
    });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && drawer.classList.contains("open")) {
            setOpen(false);
        }
    });
}

export async function syncNavbarAuthState() {
    const navbar = document.querySelector(".navbar");
    if (!navbar) return;

    ensureMobileNavigation(navbar);

    const fbUser = await waitForAuthUser();
    const cached = getCachedUser();
    const isSignedIn = Boolean(fbUser || cached?.uid);

    document.querySelectorAll(".nav-actions, .mobile-drawer-actions").forEach((container) => {
        const loginBtn = container.querySelector('a[href="login.html"]');
        const signupBtn = container.querySelector('a[href="signup.html"]');

        if (isSignedIn && loginBtn && signupBtn) {
            loginBtn.textContent = cached?.role === "admin" ? "Admin Panel" : "Dashboard";
            loginBtn.href = cached?.role === "admin" ? "../../admin-panel/admin-dashboard.html" : "dashboard.html";

            signupBtn.textContent = "Log Out";
            signupBtn.href = "#";
            signupBtn.addEventListener("click", (e) => {
                e.preventDefault();
                logoutUser("index.html");
            });
        }
    });
}
