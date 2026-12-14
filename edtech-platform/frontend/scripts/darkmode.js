(() => {
    const savedTheme = localStorage.getItem('color-theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initialDark = savedTheme === 'dark' || (!savedTheme && prefersDark);

    const SUN_SVG = '<svg class="stx-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/></svg>';
    const MOON_SVG = '<svg class="stx-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>';

    const applyTheme = (mode) => {
        const isDark = mode === 'dark';
        const body = document.body;
        if (body) {
            body.classList.toggle('dark-mode', isDark);
            body.classList.toggle('light-mode', !isDark);
        }
        const themeToggleBtn = document.getElementById('theme-toggle');
        if (themeToggleBtn) {
            themeToggleBtn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
            themeToggleBtn.setAttribute('aria-pressed', String(isDark));
            themeToggleBtn.innerHTML = isDark ? SUN_SVG : MOON_SVG;
        }
    };

    if (document.body) {
        applyTheme(initialDark ? 'dark' : 'light');
    }

    document.addEventListener('DOMContentLoaded', () => {
        const currentSaved = localStorage.getItem('color-theme');
        const currentDark = currentSaved === 'dark' || (!currentSaved && prefersDark);
        applyTheme(currentDark ? 'dark' : 'light');

        const themeToggleBtn = document.getElementById('theme-toggle');
        if (themeToggleBtn) {
            themeToggleBtn.addEventListener('click', () => {
                const next = document.body.classList.contains('dark-mode') ? 'light' : 'dark';
                localStorage.setItem('color-theme', next);
                applyTheme(next);
            });
        }
    });
})();
