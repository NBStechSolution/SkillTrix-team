/**
 * Inline crisp SVG icon & visual category artwork helpers for SkillTrix Concept A UI.
 */

function svgWrap(pathBody, sizeClass = "stx-icon") {
    return `<svg class="${sizeClass}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${pathBody}</svg>`;
}

export const ICONS = {
    book: svgWrap('<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>'),
    award: svgWrap('<circle cx="12" cy="8" r="6"/><path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11"/>'),
    trophy: svgWrap('<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>'),
    video: svgWrap('<path d="m22 8-6 4 6 4V8Z"/><rect width="14" height="12" x="2" y="6" rx="2" ry="2"/>'),
    message: svgWrap('<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>'),
    settings: svgWrap('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
    bell: svgWrap('<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>'),
    sparkles: svgWrap('<path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>'),
    play: svgWrap('<polygon points="6 3 20 12 6 21 6 3"/>'),
    clock: svgWrap('<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>'),
    layers: svgWrap('<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>'),
    search: svgWrap('<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>'),
    eye: svgWrap('<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>'),
    eyeOff: svgWrap('<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>'),
    shieldCheck: svgWrap('<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>'),
    checkCircle: svgWrap('<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>'),
    flame: svgWrap('<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6 .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/>'),
    home: svgWrap('<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>'),
};

export function getRankMedalSvg(rankOrPos) {
    const map = {
        1: { fill: "#D97706", rim: "#FEF3C7", label: "1" },
        2: { fill: "#64748B", rim: "#F1F5F9", label: "2" },
        3: { fill: "#B45309", rim: "#FFEDD5", label: "3" },
    };
    const cfg = map[rankOrPos];
    if (!cfg) {
        return `<span class="tnum" style="font-size:1rem; font-weight:700; color:var(--text-muted); min-width:28px; text-align:center;">#${Number(rankOrPos) || "-"}</span>`;
    }
    return `<svg width="32" height="32" viewBox="0 0 32 32" aria-label="Rank ${cfg.label}" style="flex-shrink:0;">
        <circle cx="16" cy="16" r="14" fill="${cfg.rim}" stroke="${cfg.fill}" stroke-width="2.5"/>
        <circle cx="16" cy="16" r="10" fill="${cfg.fill}"/>
        <text x="16" y="20" text-anchor="middle" fill="#FFFFFF" font-family="Inter,sans-serif" font-size="11" font-weight="800">${cfg.label}</text>
    </svg>`;
}

/**
 * Reusable original geometric SVG artwork matched by domain category:
 * Programming, Web Development, Data Science, Mobile Development, UI/UX Design, Artificial Intelligence, and Fallback.
 */
export function getCourseArtworkSvg(category = "") {
    const cat = String(category || "").trim().toLowerCase();

    if (cat.includes("ai") || cat.includes("artificial")) {
        return `<svg class="course-artwork-svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <circle cx="160" cy="86" r="26" fill="none" stroke="#fff" stroke-width="2.2"/>
            <circle cx="72" cy="54" r="14" fill="none" stroke="#fff" stroke-width="2"/>
            <circle cx="248" cy="54" r="14" fill="none" stroke="#fff" stroke-width="2"/>
            <circle cx="72" cy="126" r="14" fill="none" stroke="#fff" stroke-width="2"/>
            <circle cx="248" cy="126" r="14" fill="none" stroke="#fff" stroke-width="2"/>
            <path d="M86 59 L136 78 M234 59 L184 78 M86 121 L136 95 M234 121 L184 95" fill="none" stroke="#fff" stroke-width="2"/>
            <path d="M160 44 V60 M160 112 V128 M120 86 H134 M186 86 H200" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        </svg>`;
    }

    if (cat.includes("data")) {
        return `<svg class="course-artwork-svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <rect x="64" y="102" width="24" height="44" rx="5" fill="none" stroke="#fff" stroke-width="2.2"/>
            <rect x="114" y="76" width="24" height="70" rx="5" fill="none" stroke="#fff" stroke-width="2.2"/>
            <rect x="164" y="54" width="24" height="92" rx="5" fill="none" stroke="#fff" stroke-width="2.2"/>
            <rect x="214" y="34" width="24" height="112" rx="5" fill="none" stroke="#fff" stroke-width="2.2"/>
            <path d="M62 84 L126 58 L176 42 L252 24" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
    }

    if (cat.includes("mobile")) {
        return `<svg class="course-artwork-svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <rect x="118" y="22" width="84" height="136" rx="16" fill="none" stroke="#fff" stroke-width="2.4"/>
            <rect x="130" y="40" width="60" height="86" rx="6" fill="none" stroke="#fff" stroke-width="1.8"/>
            <circle cx="160" cy="142" r="5" fill="none" stroke="#fff" stroke-width="2"/>
            <path d="M62 60 H98 M222 60 H258 M62 108 H98 M222 108 H258" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/>
        </svg>`;
    }

    if (cat.includes("design")) {
        return `<svg class="course-artwork-svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <rect x="48" y="32" width="92" height="92" rx="16" fill="none" stroke="#fff" stroke-width="2.2"/>
            <circle cx="214" cy="88" r="44" fill="none" stroke="#fff" stroke-width="2.2"/>
            <path d="M118 122 C160 40, 212 132, 274 44" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/>
            <circle cx="118" cy="122" r="5" fill="#fff"/>
            <circle cx="274" cy="44" r="5" fill="#fff"/>
        </svg>`;
    }

    if (cat.includes("program")) {
        return `<svg class="course-artwork-svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <rect x="52" y="32" width="216" height="116" rx="12" fill="none" stroke="#fff" stroke-width="2.2"/>
            <path d="M52 58 H268" fill="none" stroke="#fff" stroke-width="2"/>
            <path d="M84 82 L106 96 L84 110 M122 110 H164" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>
            <circle cx="72" cy="45" r="3" fill="#fff"/>
            <circle cx="84" cy="45" r="3" fill="#fff"/>
        </svg>`;
    }

    if (cat.includes("web")) {
        return `<svg class="course-artwork-svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
            <rect x="44" y="28" width="232" height="124" rx="14" fill="none" stroke="#fff" stroke-width="2.1"/>
            <path d="M44 54 H276" fill="none" stroke="#fff" stroke-width="2"/>
            <path d="M126 78 L96 102 L126 126 M194 78 L224 102 L194 126 M170 72 L150 132" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>`;
    }

    // Fallback geometric academy badge artwork for general / unknown categories
    return `<svg class="course-artwork-svg" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <polygon points="160,26 248,66 160,106 72,66" fill="none" stroke="#fff" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M104 82 V124 C104 140 130 150 160 150 C190 150 216 140 216 124 V82" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
        <line x1="248" y1="66" x2="248" y2="116" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;
}
