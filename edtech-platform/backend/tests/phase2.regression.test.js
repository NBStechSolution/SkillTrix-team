const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

process.env.NODE_ENV = 'test';

const { setTestAdapters, resetAdapters } = require('../config/firebase');
const { resetSeedState } = require('../config/seedData');
const { createMockFirestore, createMockAuth } = require('./mockStore');
const { createServerApp } = require('../server');

const EDTECH_ROOT = path.resolve(__dirname, '../..');

function walkFiles(dir, out = []) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name === 'node_modules' || entry.name === '.git') continue;
        const fullPath = path.join(dir, entry.name);
        if (entry.isDirectory()) walkFiles(fullPath, out);
        else out.push(fullPath);
    }
    return out;
}

function createMinimalDom() {
    const elementsById = new Map();
    const docListeners = new Map();

    function makeNode(tagName) {
        const listeners = new Map();
        const children = [];
        const node = {
            tagName: String(tagName).toUpperCase(),
            id: '',
            type: '',
            className: '',
            style: {},
            textContent: '',
            children,
            parentNode: null,
            attributes: {},
            setAttribute(k, v) {
                this.attributes[k] = String(v);
            },
            getAttribute(k) {
                return this.attributes[k] ?? null;
            },
            addEventListener(type, fn) {
                if (!listeners.has(type)) listeners.set(type, new Set());
                listeners.get(type).add(fn);
            },
            removeEventListener(type, fn) {
                listeners.get(type)?.delete(fn);
            },
            dispatchEvent(event) {
                const evt = { target: this, ...event };
                for (const fn of Array.from(listeners.get(evt.type) || [])) {
                    fn(evt);
                }
            },
            click() {
                this.dispatchEvent({ type: 'click', target: this });
            },
            focus() {
                doc.activeElement = this;
            },
            appendChild(child) {
                child.parentNode = this;
                children.push(child);
                if (child.id) elementsById.set(child.id, child);
                return child;
            },
            removeChild(child) {
                const idx = children.indexOf(child);
                if (idx >= 0) children.splice(idx, 1);
                child.parentNode = null;
                if (child.id) elementsById.delete(child.id);
            },
        };
        return node;
    }

    const head = makeNode('head');
    const body = makeNode('body');
    const doc = {
        readyState: 'complete',
        head,
        body,
        documentElement: makeNode('html'),
        activeElement: null,
        createElement: (tag) => makeNode(tag),
        getElementById: (id) => elementsById.get(id) || null,
        addEventListener(type, fn) {
            if (!docListeners.has(type)) docListeners.set(type, new Set());
            docListeners.get(type).add(fn);
        },
        removeEventListener(type, fn) {
            docListeners.get(type)?.delete(fn);
        },
        dispatchKey(key) {
            for (const fn of Array.from(docListeners.get('keydown') || [])) {
                fn({ key });
            }
        },
    };
    return doc;
}

test('Phase 2 cleanup invariants: dead files removed, local logo & shared CSS active, zero native dialogs or inline styles remain', () => {
    assert.equal(fs.existsSync(path.join(EDTECH_ROOT, 'utils/createQR.js')), false);
    assert.equal(fs.existsSync(path.join(EDTECH_ROOT, 'backend/config/database.js')), false);
    assert.equal(fs.existsSync(path.join(EDTECH_ROOT, 'simple-server.js')), false);
    assert.equal(fs.existsSync(path.join(EDTECH_ROOT, 'frontend/assets/skilltrix-logo.svg')), true);
    assert.equal(fs.existsSync(path.join(EDTECH_ROOT, 'frontend/styles/auth.css')), true);
    assert.equal(fs.existsSync(path.join(EDTECH_ROOT, 'frontend/styles/pages.css')), true);
    assert.equal(fs.existsSync(path.join(EDTECH_ROOT, 'frontend/public/404.html')), true);
    assert.equal(fs.existsSync(path.join(EDTECH_ROOT, 'frontend/public/500.html')), true);

    const rootPkg = JSON.parse(fs.readFileSync(path.join(EDTECH_ROOT, 'package.json'), 'utf8'));
    const backendPkg = JSON.parse(fs.readFileSync(path.join(EDTECH_ROOT, 'backend/package.json'), 'utf8'));
    const frontendPkg = JSON.parse(fs.readFileSync(path.join(EDTECH_ROOT, 'frontend/package.json'), 'utf8'));
    assert.equal(rootPkg.dependencies['express-async-handler'], undefined);
    assert.equal(backendPkg.dependencies['express-async-handler'], undefined);
    assert.equal(rootPkg.type, 'commonjs');
    assert.equal(backendPkg.type, 'commonjs');
    assert.equal(frontendPkg.type, 'module');

    const files = walkFiles(EDTECH_ROOT);
    for (const file of files) {
        if (file.includes(`${path.sep}tests${path.sep}`)) continue;
        if (!/\.(html|js)$/i.test(file)) continue;
        const txt = fs.readFileSync(file, 'utf8');
        assert.equal(txt.includes('i.ibb.co'), false, `External logo found in ${file}`);
        const codeOnly = txt.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '');
        assert.equal(/\b(alert|confirm|prompt)\s*\(/.test(codeOnly), false, `Native dialog found in ${file}`);
        if (file.endsWith('.html')) {
            assert.equal(/<style>/i.test(txt), false, `Inline <style> found in ${file}`);
        }
    }
});

test('Server serves 404.html for unmatched HTML page routes while preserving JSON 404 for /api/*', async () => {
    const mockDb = createMockFirestore();
    const mockAuth = createMockAuth();
    setTestAdapters({ db: mockDb, auth: mockAuth });

    const { server } = createServerApp();
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
        const html404 = await fetch(`${baseUrl}/non-existent-page`, {
            headers: { Accept: 'text/html' },
        });
        assert.equal(html404.status, 404);
        const htmlBody = await html404.text();
        assert.match(htmlBody, /404 Page Not Found/i);

        const api404 = await fetch(`${baseUrl}/api/non-existent-endpoint`, {
            headers: { Accept: 'application/json' },
        });
        assert.equal(api404.status, 404);
        const apiJson = await api404.json();
        assert.equal(apiJson.error, 'API endpoint not found');
    } finally {
        server.close();
        resetAdapters();
    }
});

test('Shared toast.js and modal.js render XSS-safe notifications, cross-redirect flashes, and keyboard-accessible confirm promises', async () => {
    const prevDoc = global.document;
    const prevStorage = global.sessionStorage;

    const fakeDoc = createMinimalDom();
    const storageMap = new Map();
    global.document = fakeDoc;
    global.sessionStorage = {
        getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
        setItem: (k, v) => storageMap.set(k, String(v)),
        removeItem: (k) => storageMap.delete(k),
    };

    try {
        const toastUrl = pathToFileURL(
            path.resolve(__dirname, '../../frontend/components/toast.js')
        ).href;
        const modalUrl = pathToFileURL(
            path.resolve(__dirname, '../../frontend/components/modal.js')
        ).href;
        const { showToast, flashToast, consumeFlashToast } = await import(toastUrl);
        const { showConfirmModal } = await import(modalUrl);

        // Toast renders message safely and dismisses cleanly on close button
        const toastNode = showToast('Course saved <script>x</script>', { type: 'success', duration: 0 });
        assert.ok(toastNode);
        assert.equal(toastNode.children[1].textContent, 'Course saved <script>x</script>');
        const region = fakeDoc.getElementById('skilltrix-toast-region');
        assert.equal(region.children.length, 1);
        toastNode.children[2].click();
        assert.equal(region.children.length, 0);

        // Flash toast round-trip across redirects
        flashToast('Admin required', 'error');
        assert.equal(consumeFlashToast(), true);
        assert.equal(consumeFlashToast(), false);
        assert.equal(region.children.length, 1);

        // Confirm modal resolves true on confirm and false on Escape
        const confirmPromise = showConfirmModal({ title: 'Delete', message: 'Confirm delete?', danger: true });
        const backdrop1 = fakeDoc.body.children[fakeDoc.body.children.length - 1];
        const confirmBtn = backdrop1.children[0].children[2].children[1];
        assert.match(confirmBtn.className, /is-danger/);
        confirmBtn.click();
        assert.equal(await confirmPromise, true);

        const escapePromise = showConfirmModal({ title: 'Cancel Test', message: 'Press Escape?' });
        fakeDoc.dispatchKey('Escape');
        assert.equal(await escapePromise, false);
    } finally {
        if (prevDoc === undefined) delete global.document;
        else global.document = prevDoc;
        if (prevStorage === undefined) delete global.sessionStorage;
        else global.sessionStorage = prevStorage;
    }
});

test('Deep audit security & integrity: photoUrl validation, cold-start /api/public/stats seeding, review rating bounds, and prod 500 masking', async () => {
    resetSeedState();
    const prevEnv = process.env.NODE_ENV;
    const mockDb = createMockFirestore();
    const mockAuth = createMockAuth({
        'stu-tok': { uid: 'uid_audit_stu', email: 'audit@skilltrix.dev', name: 'Audit User' },
    });

    await mockDb.collection('students').doc('uid_audit_stu').set({
        uid: 'uid_audit_stu',
        email: 'audit@skilltrix.dev',
        displayName: 'Audit User',
        enrolledCourses: ['course_1'],
    });

    setTestAdapters({ db: mockDb, auth: mockAuth });

    const { server } = createServerApp({
        NODE_ENV: 'development',
        CORS_ORIGINS: 'http://localhost:5000',
    });
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
        // 1. Cold-start /api/public/stats seeds starter catalog cleanly
        const statsRes = await fetch(`${baseUrl}/api/public/stats`);
        assert.equal(statsRes.status, 200);
        const statsJson = await statsRes.json();
        assert.ok(statsJson.data.coursesCount >= 3);

        // 2. photoUrl rejects javascript: URLs and accepts https:// URLs
        const badPhoto = await fetch(`${baseUrl}/api/auth/profile`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer stu-tok' },
            body: JSON.stringify({ photoUrl: 'javascript:alert(1)' }),
        });
        assert.equal(badPhoto.status, 400);

        const goodPhoto = await fetch(`${baseUrl}/api/auth/profile`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer stu-tok' },
            body: JSON.stringify({ photoUrl: 'https://cdn.example.com/avatar.png' }),
        });
        assert.equal(goodPhoto.status, 200);
        const goodPhotoJson = await goodPhoto.json();
        assert.equal(goodPhotoJson.data.photoUrl, 'https://cdn.example.com/avatar.png');

        // 3. Review rating bounds check
        const badReview = await fetch(`${baseUrl}/api/reviews`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer stu-tok' },
            body: JSON.stringify({ courseId: 'course_1', rating: 99, comment: 'Too high' }),
        });
        assert.equal(badReview.status, 400);

        // 4. Production hides internal 500 error details on controllers
        process.env.NODE_ENV = 'production';
        setTestAdapters({ db: null, auth: mockAuth });
        const prodErrRes = await fetch(`${baseUrl}/api/auth/profile`, {
            headers: { Authorization: 'Bearer stu-tok' },
        });
        assert.equal(prodErrRes.status, 500);
        const prodErrJson = await prodErrRes.json();
        assert.equal(prodErrJson.details, undefined);
    } finally {
        process.env.NODE_ENV = prevEnv;
        server.close();
        resetAdapters();
        resetSeedState();
    }
});

test('Commercial UI redesign invariants: tokens, components, icons, skeletons, catalog/player/quiz controls, and valid asset/module imports', async () => {
    // 1. Core design system files exist and wire correctly
    const tokensPath = path.join(EDTECH_ROOT, 'frontend/styles/tokens.css');
    const componentsPath = path.join(EDTECH_ROOT, 'frontend/styles/components.css');
    const mainCssPath = path.join(EDTECH_ROOT, 'frontend/styles/main.css');
    assert.equal(fs.existsSync(tokensPath), true);
    assert.equal(fs.existsSync(componentsPath), true);
    const mainCss = fs.readFileSync(mainCssPath, 'utf8');
    assert.match(mainCss, /@import\s+["']\.\/tokens\.css["'];/);
    assert.match(mainCss, /@import\s+["']\.\/components\.css["'];/);

    // 2. Key upgraded HTML controls exist across catalog, player, quiz, result, auth, dashboard
    const checks = [
        ['frontend/public/courses.html', ['courses-sort', 'data-cat-chip', 'courses-result-count']],
        ['frontend/public/course-details.html', ['prev-lesson-btn', 'next-lesson-btn', 'playback-speed-select', 'course-progress-bar']],
        ['frontend/public/quiz.html', ['quiz-progress-bar']],
        ['frontend/public/quiz-result.html', ['result-score-ring-circle', 'result-status-pill']],
        ['frontend/public/login.html', ['auth-split-shell', 'data-password-toggle']],
        ['frontend/public/signup.html', ['auth-split-shell', 'data-password-toggle']],
        ['frontend/public/dashboard.html', ['data-ai-prompt', 'active-courses-grid']],
    ];
    for (const [relPath, markers] of checks) {
        const html = fs.readFileSync(path.join(EDTECH_ROOT, relPath), 'utf8');
        for (const marker of markers) {
            assert.equal(html.includes(marker), true, `Missing "${marker}" in ${relPath}`);
        }
    }

    // 3. Every HTML stylesheet/script ref, CSS @import, and JS relative import resolves on disk
    const allFiles = walkFiles(EDTECH_ROOT);
    const broken = [];
    for (const file of allFiles) {
        if (file.includes(`${path.sep}backend${path.sep}`)) continue;
        const txt = fs.readFileSync(file, 'utf8');
        if (file.endsWith('.html')) {
            const re = /(?:href|src)=["'](?!https?:|#|mailto:|javascript:|data:|\$\{)([^"'?#]+)(?:[?#][^"']*)?["']/g;
            let m;
            while ((m = re.exec(txt)) !== null) {
                const target = m[1].startsWith('/')
                    ? path.join(EDTECH_ROOT, m[1].slice(1))
                    : path.resolve(path.dirname(file), m[1]);
                if (!fs.existsSync(target)) broken.push(`${path.relative(EDTECH_ROOT, file)} -> ${m[1]}`);
            }
        } else if (file.endsWith('.css')) {
            const re = /@import\s+["']([^"']+)["']/g;
            let m;
            while ((m = re.exec(txt)) !== null) {
                const target = path.resolve(path.dirname(file), m[1]);
                if (!fs.existsSync(target)) broken.push(`${path.relative(EDTECH_ROOT, file)} -> ${m[1]}`);
            }
        } else if (file.endsWith('.js')) {
            const re = /(?:import\s+[^;]*?from\s+["'](\.[^"']+)["']|import\(["'](\.[^"']+)["']\))/g;
            let m;
            while ((m = re.exec(txt)) !== null) {
                const modRef = m[1] || m[2];
                const target = path.resolve(path.dirname(file), modRef);
                if (!fs.existsSync(target)) broken.push(`${path.relative(EDTECH_ROOT, file)} -> ${modRef}`);
            }
        }
    }
    assert.deepEqual(broken, []);

    // 4. icons.js and skeletons.js execute cleanly and generate SVG / 3 skeleton cards
    const iconsUrl = pathToFileURL(path.resolve(__dirname, '../../frontend/components/icons.js')).href;
    const skeletonsUrl = pathToFileURL(path.resolve(__dirname, '../../frontend/components/skeletons.js')).href;
    const { ICONS, getRankMedalSvg, getCourseArtworkSvg } = await import(iconsUrl);
    const { renderCourseSkeletons } = await import(skeletonsUrl);

    assert.match(ICONS.book, /<svg\b/);
    assert.match(ICONS.eye, /<svg\b/);
    assert.match(getRankMedalSvg(1), /<svg\b/);
    assert.match(getCourseArtworkSvg('Data Science'), /<svg\b/);

    const prevDoc = global.document;
    global.document = createMinimalDom();
    try {
        const container = global.document.createElement('div');
        renderCourseSkeletons(container, 3);
        assert.equal(container.children.length, 3);
        assert.equal(container.children[0].className, 'skeleton-card');
    } finally {
        if (prevDoc === undefined) delete global.document;
        else global.document = prevDoc;
    }
});

test('Upgraded builder, thumbnailUrl validation, admin quiz editor endpoint, whiteboard width/eraser sync, and UI upgrade controls', async () => {
    resetSeedState();
    const { attachSocketHandlers } = require('../services/socketHandler');

    const mockDb = createMockFirestore();
    await mockDb.collection('students').doc('uid_adm_upg').set({
        uid: 'uid_adm_upg',
        email: 'admin-upg@skilltrix.dev',
        displayName: 'Admin Builder',
        role: 'admin',
    });
    await mockDb.collection('students').doc('uid_stu_upg').set({
        uid: 'uid_stu_upg',
        email: 'stu-upg@skilltrix.dev',
        displayName: 'Student Tester',
        role: 'student',
        enrolledCourses: ['upg_room'],
    });

    const mockAuth = createMockAuth({
        'adm-tok': { uid: 'uid_adm_upg', email: 'admin-upg@skilltrix.dev' },
        'stu-tok': { uid: 'uid_stu_upg', email: 'stu-upg@skilltrix.dev' },
    });
    setTestAdapters({ db: mockDb, auth: mockAuth });

    const { server } = createServerApp({
        NODE_ENV: 'development',
        CORS_ORIGINS: 'http://localhost:5051',
    });
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
        // 1. Reject javascript: thumbnailUrl on course creation
        const badCourseRes = await fetch(`${baseUrl}/api/courses`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer adm-tok' },
            body: JSON.stringify({
                title: 'Unsafe Thumb Course',
                description: 'Test',
                category: 'Web Dev',
                price: 499,
                instructor: 'Admin Builder',
                thumbnailUrl: 'javascript:alert(1)',
            }),
        });
        assert.equal(badCourseRes.status, 400);

        // 2. Accept valid https thumbnailUrl + multi-lesson modules + save quiz
        const goodCourseRes = await fetch(`${baseUrl}/api/courses`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer adm-tok' },
            body: JSON.stringify({
                title: 'Multi-Lesson Architecture',
                description: 'Full curriculum builder test',
                category: 'Web Dev',
                price: 1299,
                instructor: 'Admin Builder',
                thumbnailUrl: 'https://cdn.example.com/courses/arch.jpg',
                modules: [
                    {
                        id: 'mod_1',
                        title: 'Module 1: Foundations',
                        lessons: [
                            { id: 'l1', title: 'Intro', duration: '10:00', videoUrl: 'https://cdn.example.com/v1.mp4' },
                            { id: 'l2', title: 'Patterns', duration: '15:00', videoUrl: 'https://cdn.example.com/v2.mp4' },
                        ],
                    },
                ],
            }),
        });
        assert.equal(goodCourseRes.status, 201);
        const createdCourse = await goodCourseRes.json();
        assert.equal(createdCourse.data.thumbnailUrl, 'https://cdn.example.com/courses/arch.jpg');
        assert.equal(createdCourse.data.modules[0].lessons.length, 2);

        await fetch(`${baseUrl}/api/quizzes/${encodeURIComponent(createdCourse.id)}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer adm-tok' },
            body: JSON.stringify({
                title: 'Builder Quiz',
                passingScore: 50,
                questions: [
                    { id: 'q1', question: 'Q1?', options: ['A', 'B', 'C'], correctIndex: 2 },
                ],
            }),
        });

        // 3. Student cannot access /api/quizzes/:courseId/admin, admin gets correctIndex back
        const stuAdminQuiz = await fetch(`${baseUrl}/api/quizzes/${encodeURIComponent(createdCourse.id)}/admin`, {
            headers: { Authorization: 'Bearer stu-tok' },
        });
        assert.equal(stuAdminQuiz.status, 403);

        const admAdminQuiz = await fetch(`${baseUrl}/api/quizzes/${encodeURIComponent(createdCourse.id)}/admin`, {
            headers: { Authorization: 'Bearer adm-tok' },
        });
        assert.equal(admAdminQuiz.status, 200);
        const admQuizJson = await admAdminQuiz.json();
        assert.equal(admQuizJson.data.questions[0].correctIndex, 2);

        // 4. Socket whiteboard draw_line preserves clamped brush width & eraser flag
        const rooms = new Map();
        const mws = [];
        let onConn = null;
        const fakeIo = {
            use(fn) { mws.push(fn); },
            on(e, cb) { if (e === 'connection') onConn = cb; },
            emit() {},
            to(r) {
                return {
                    emit(ev, d) {
                        for (const m of (rooms.get(r) || [])) m.received.push({ ev, d });
                    },
                };
            },
        };
        function makeSock(id, tok) {
            const h = {};
            const s = {
                id,
                handshake: { auth: { token: tok } },
                received: [],
                on(ev, cb) { h[ev] = cb; },
                emit(ev, d) { s.received.push({ ev, d }); },
                join(r) { if (!rooms.has(r)) rooms.set(r, new Set()); rooms.get(r).add(s); },
                leave(r) { rooms.get(r)?.delete(s); },
                to(r) {
                    return {
                        emit(ev, d) {
                            for (const m of (rooms.get(r) || [])) if (m.id !== s.id) m.received.push({ ev, d });
                        },
                    };
                },
                async fire(ev, p) { if (h[ev]) await h[ev](p); },
            };
            return s;
        }
        attachSocketHandlers(fakeIo);
        const sAdm = makeSock('adm', 'adm-tok');
        const sStu = makeSock('stu', 'stu-tok');
        await new Promise((r) => mws[0](sAdm, r));
        await new Promise((r) => mws[0](sStu, r));
        onConn(sAdm);
        onConn(sStu);
        await sAdm.fire('join_class', { roomId: 'upg_room' });
        await sStu.fire('join_class', { roomId: 'upg_room' });
        await sAdm.fire('draw_line', { roomId: 'upg_room', x0: 0.1, y0: 0.1, x1: 0.4, y1: 0.4, color: '#FFFFFF', width: 99, erase: true });
        const drawEvt = sStu.received.find((e) => e.ev === 'draw_line');
        assert.ok(drawEvt);
        assert.equal(drawEvt.d.width, 28);
        assert.equal(drawEvt.d.erase, true);

        // 5. Verify upgraded HTML controls exist on disk
        const upgradeChecks = [
            ['admin-panel/add-course.html', ['lessons-builder-list', 'quiz-builder-list', 'courseThumbnailUrl', 'add-lesson-btn', 'add-quiz-question-btn']],
            ['frontend/public/live-class.html', ['brush-size-thin', 'brush-size-medium', 'brush-size-thick', 'tool-eraser']],
            ['frontend/public/messages.html', ['unread-badge', 'chat-date-divider']],
            ['frontend/public/dashboard.html', ['ai-typing-msg', 'course-cover-img']],
        ];
        for (const [relPath, markers] of upgradeChecks) {
            const txt = fs.readFileSync(path.join(EDTECH_ROOT, relPath), 'utf8');
            for (const marker of markers) {
                assert.equal(txt.includes(marker), true, `Missing "${marker}" in ${relPath}`);
            }
        }
    } finally {
        server.close();
        resetAdapters();
        resetSeedState();
    }
});

test('Security headers, rate limiter, Razorpay webhook idempotency, invoices, refunds, assignments, support inbox, storage hook & account deletion', async () => {
    resetSeedState();
    const crypto = require('node:crypto');
    const { createRateLimiter } = require('../middleware/securityMiddleware');

    const prevEnv = process.env.NODE_ENV;
    const prevWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    process.env.RAZORPAY_WEBHOOK_SECRET = 'whsec_test_secret_123';

    const mockDb = createMockFirestore();
    await mockDb.collection('students').doc('uid_fin_adm').set({
        uid: 'uid_fin_adm',
        email: 'fin-adm@skilltrix.dev',
        displayName: 'Finance Admin',
        role: 'admin',
    });
    await mockDb.collection('students').doc('uid_stu_a').set({
        uid: 'uid_stu_a',
        email: 'stu-a@skilltrix.dev',
        displayName: 'Student Alpha',
        role: 'student',
        enrolledCourses: [],
    });
    await mockDb.collection('students').doc('uid_stu_b').set({
        uid: 'uid_stu_b',
        email: 'stu-b@skilltrix.dev',
        displayName: 'Student Beta',
        role: 'student',
        enrolledCourses: [],
    });

    await mockDb.collection('courses').doc('course_fin').set({
        title: 'Webhook & Assignment Track',
        description: 'Testing billing + assignments',
        category: 'Web Dev',
        price: 1000,
        instructor: 'Finance Admin',
        status: 'Published',
        modules: [],
    });

    await mockDb.collection('paymentOrders').doc('order_wh_1').set({
        orderId: 'order_wh_1',
        uid: 'uid_stu_a',
        courseId: 'course_fin',
        courseTitle: 'Webhook & Assignment Track',
        basePrice: 1000,
        tax: 180,
        discount: 0,
        total: 1180,
        currency: 'INR',
        status: 'created',
    });

    const deletedAuthUids = [];
    const uploadedCertFiles = [];
    const mockAuth = createMockAuth({
        'fin-adm': { uid: 'uid_fin_adm', email: 'fin-adm@skilltrix.dev' },
        'stu-a': { uid: 'uid_stu_a', email: 'stu-a@skilltrix.dev' },
        'stu-b': { uid: 'uid_stu_b', email: 'stu-b@skilltrix.dev' },
    });
    mockAuth.deleteUser = async (uid) => { deletedAuthUids.push(uid); };

    const mockStorage = {
        bucket() {
            return {
                async upload(localPath, opts) {
                    uploadedCertFiles.push({ localPath, destination: opts.destination });
                },
            };
        },
    };

    setTestAdapters({ db: mockDb, auth: mockAuth, storage: mockStorage });

    const { server } = createServerApp({
        NODE_ENV: 'development',
        CORS_ORIGINS: 'http://localhost:5051',
    });
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
        // 1. Security headers present on responses
        const healthRes = await fetch(`${baseUrl}/api/health`);
        assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');
        assert.equal(healthRes.headers.get('x-frame-options'), 'DENY');
        assert.equal(healthRes.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');

        // 2. Sliding-window rate limiter enforces 429 + Retry-After when over max
        const limiter = createRateLimiter({ windowMs: 2000, max: 2, keyPrefix: 'unit_test', forceEnable: true });
        let blockedStatus = 0;
        for (let i = 0; i < 3; i += 1) {
            const fakeRes = {
                headers: {},
                statusCode: 200,
                setHeader(k, v) { this.headers[k] = v; },
                status(code) { this.statusCode = code; return this; },
                json() { blockedStatus = this.statusCode; return this; },
            };
            limiter({ ip: '127.0.0.99' }, fakeRes, () => {});
        }
        assert.equal(blockedStatus, 429);

        // 3. Razorpay webhook rejects tampered signatures and processes payment.captured idempotently
        const webhookBody = JSON.stringify({
            event: 'payment.captured',
            payload: { payment: { entity: { id: 'pay_wh_999', order_id: 'order_wh_1' } } },
        });
        const badWh = await fetch(`${baseUrl}/api/payments/webhook`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': 'invalid_sig' },
            body: webhookBody,
        });
        assert.equal(badWh.status, 400);

        const goodSig = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(webhookBody).digest('hex');
        const okWh1 = await fetch(`${baseUrl}/api/payments/webhook`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': goodSig },
            body: webhookBody,
        });
        assert.equal(okWh1.status, 200);
        const okWh1Json = await okWh1.json();
        assert.equal(okWh1Json.processed, 'payment.captured');

        // Replay duplicate webhook -> returns 200 alreadyProcessed without double payment
        const okWh2 = await fetch(`${baseUrl}/api/payments/webhook`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-razorpay-signature': goodSig },
            body: webhookBody,
        });
        assert.equal(okWh2.status, 200);
        const okWh2Json = await okWh2.json();
        assert.equal(okWh2Json.alreadyProcessed, true);

        // 4. Student Alpha invoice access succeeds; Student Beta denied; Admin can refund once
        const invDenied = await fetch(`${baseUrl}/api/payments/pay_wh_999/invoice`, {
            headers: { Authorization: 'Bearer stu-b' },
        });
        assert.equal(invDenied.status, 403);

        const invOk = await fetch(`${baseUrl}/api/payments/pay_wh_999/invoice`, {
            headers: { Authorization: 'Bearer stu-a' },
        });
        assert.equal(invOk.status, 200);
        const invJson = await invOk.json();
        assert.equal(invJson.data.tax, 180);
        assert.equal(invJson.data.total, 1180);

        const stuRefund = await fetch(`${baseUrl}/api/payments/pay_wh_999/refund`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer stu-a' },
            body: JSON.stringify({ reason: 'Unauthorized attempt' }),
        });
        assert.equal(stuRefund.status, 403);

        const admRefund = await fetch(`${baseUrl}/api/payments/pay_wh_999/refund`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fin-adm' },
            body: JSON.stringify({ reason: 'Duplicate order' }),
        });
        assert.equal(admRefund.status, 200);
        assert.equal((await admRefund.json()).data.status, 'refunded');

        // 5. Assignments lifecycle: Admin create -> Unenrolled blocked -> Enrolled submit -> Admin grade -> Student view
        const createAssignRes = await fetch(`${baseUrl}/api/assignments`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fin-adm' },
            body: JSON.stringify({
                courseId: 'course_fin',
                title: 'API Project',
                instructions: 'Build and submit repo link',
                maxScore: 100,
            }),
        });
        assert.equal(createAssignRes.status, 201);
        const assignId = (await createAssignRes.json()).data.id;

        const unenrolledSubmit = await fetch(`${baseUrl}/api/assignments/${encodeURIComponent(assignId)}/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer stu-b' },
            body: JSON.stringify({ notes: 'Not enrolled attempt' }),
        });
        assert.equal(unenrolledSubmit.status, 403);

        const enrolledSubmit = await fetch(`${baseUrl}/api/assignments/${encodeURIComponent(assignId)}/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer stu-a' },
            body: JSON.stringify({ submissionUrl: 'https://github.com/student/api-project', notes: 'Done' }),
        });
        assert.equal(enrolledSubmit.status, 200);
        const submissionId = (await enrolledSubmit.json()).data.id;

        const gradeRes = await fetch(`${baseUrl}/api/assignments/submissions/${encodeURIComponent(submissionId)}/grade`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fin-adm' },
            body: JSON.stringify({ score: 94, feedback: 'Clean test coverage' }),
        });
        assert.equal(gradeRes.status, 200);

        const stuAssignView = await fetch(`${baseUrl}/api/assignments/course/course_fin`, {
            headers: { Authorization: 'Bearer stu-a' },
        });
        assert.equal(stuAssignView.status, 200);
        const assignItems = (await stuAssignView.json()).data;
        assert.equal(assignItems[0].mySubmission.score, 94);
        assert.equal(assignItems[0].mySubmission.feedback, 'Clean test coverage');

        // 6. Support contact + newsletter + Admin resolve + Storage cert upload hook + Account deletion
        await fetch(`${baseUrl}/api/contact`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'Beta Learner', email: 'stu-b@skilltrix.dev', message: 'Need help' }),
        });
        await fetch(`${baseUrl}/api/newsletter`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'news@skilltrix.dev' }),
        });
        const contactsRes = await fetch(`${baseUrl}/api/admin/contacts`, {
            headers: { Authorization: 'Bearer fin-adm' },
        });
        const contacts = (await contactsRes.json()).data;
        assert.equal(contacts.length >= 1, true);

        const patchContact = await fetch(`${baseUrl}/api/admin/contacts/${encodeURIComponent(contacts[0].id)}`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer fin-adm' },
            body: JSON.stringify({ status: 'resolved' }),
        });
        assert.equal((await patchContact.json()).data.status, 'resolved');

        const newsRes = await fetch(`${baseUrl}/api/admin/newsletter`, {
            headers: { Authorization: 'Bearer fin-adm' },
        });
        assert.equal((await newsRes.json()).data.length >= 1, true);

        // Certificate unlock calls optional storage upload hook
        await mockDb.collection('certificates').doc('CERT-STOR-1').set({
            certificateId: 'CERT-STOR-1',
            uid: 'uid_stu_a',
            studentId: 'STU-00001',
            studentName: 'Student Alpha',
            courseId: 'course_fin',
            courseName: 'Webhook & Assignment Track',
            score: 90,
            rank: 'Gold',
            status: 'pending_approval',
        });
        const unlockRes = await fetch(`${baseUrl}/api/certificates/CERT-STOR-1/unlock`, {
            method: 'POST',
            headers: { Authorization: 'Bearer fin-adm' },
        });
        assert.equal(unlockRes.status, 200);
        assert.equal(uploadedCertFiles.some((f) => f.destination === 'certificates/CERT-STOR-1.pdf'), true);
        try {
            const pdfFile = require('../services/certificateGenerator').getCertificateOutputPath('CERT-STOR-1');
            if (fs.existsSync(pdfFile)) fs.unlinkSync(pdfFile);
        } catch (_) {}

        // Self-service account deletion removes student doc and invokes auth.deleteUser
        const delAccRes = await fetch(`${baseUrl}/api/auth/account`, {
            method: 'DELETE',
            headers: { Authorization: 'Bearer stu-b' },
        });
        assert.equal(delAccRes.status, 200);
        assert.equal(deletedAuthUids.includes('uid_stu_b'), true);
        const remainingStuB = await mockDb.collection('students').doc('uid_stu_b').get();
        assert.equal(remainingStuB.exists, false);

        // 7. New UI & DevOps files exist
        const newFiles = [
            'frontend/public/my-orders.html',
            'admin-panel/assignments.html',
            'admin-panel/support.html',
            'backend/middleware/securityMiddleware.js',
            'database/assignments/assignmentModel.js',
            'Dockerfile',
            '.dockerignore',
        ];
        for (const f of newFiles) {
            assert.equal(fs.existsSync(path.join(EDTECH_ROOT, f)), true, `Missing ${f}`);
        }
        assert.equal(fs.existsSync(path.resolve(EDTECH_ROOT, '../.github/workflows/ci.yml')), true);
    } finally {
        process.env.NODE_ENV = prevEnv;
        if (prevWebhookSecret === undefined) delete process.env.RAZORPAY_WEBHOOK_SECRET;
        else process.env.RAZORPAY_WEBHOOK_SECRET = prevWebhookSecret;
        server.close();
        resetAdapters();
        resetSeedState();
    }
});

test('Payments-on-hold E2E flow: CORS PATCH & Render origin, free course_4 enrollment -> progress -> quiz -> certificate unlock -> PDF download -> verify', async () => {
    resetSeedState();
    const { buildCorsConfig } = require('../config/cors');

    // 1. CORS includes PATCH & auto-recognizes Render production host
    const corsCfg = buildCorsConfig({
        NODE_ENV: 'production',
        RENDER_EXTERNAL_URL: 'https://skilltrix-platform.onrender.com',
    });
    assert.equal(corsCfg.corsOptions.methods.includes('PATCH'), true);
    assert.equal(corsCfg.allowedOrigins.includes('https://skilltrix-platform.onrender.com'), true);

    const mockDb = createMockFirestore();
    await mockDb.collection('students').doc('uid_e2e_adm').set({
        uid: 'uid_e2e_adm',
        email: 'e2e-adm@skilltrix.dev',
        displayName: 'E2E Admin',
        role: 'admin',
    });
    const mockAuth = createMockAuth({
        'e2e-adm': { uid: 'uid_e2e_adm', email: 'e2e-adm@skilltrix.dev', name: 'E2E Admin' },
        'e2e-stu': { uid: 'uid_e2e_stu', email: 'e2e-stu@skilltrix.dev', name: 'E2E Student' },
    });
    setTestAdapters({ db: mockDb, auth: mockAuth });

    const { server } = createServerApp({
        NODE_ENV: 'development',
        CORS_ORIGINS: 'http://localhost:5051',
    });
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    let certId = null;

    try {
        // 2. Register new student
        const regRes = await fetch(`${baseUrl}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer e2e-stu' },
            body: JSON.stringify({ displayName: 'E2E Student', phone: '+91 9876500001' }),
        });
        assert.equal(regRes.status, 201);

        // 3. Paid course_1 blocks direct free enroll with 402; Free course_4 enrolls immediately
        const paidTry = await fetch(`${baseUrl}/api/courses/course_1/enroll`, {
            method: 'POST',
            headers: { Authorization: 'Bearer e2e-stu' },
        });
        assert.equal(paidTry.status, 402);

        const freeEnroll = await fetch(`${baseUrl}/api/courses/course_4/enroll`, {
            method: 'POST',
            headers: { Authorization: 'Bearer e2e-stu' },
        });
        assert.equal(freeEnroll.status, 200);
        assert.equal((await freeEnroll.json()).freeEnrollment, true);

        // 4. Complete lesson progress on course_4
        const progRes = await fetch(`${baseUrl}/api/courses/course_4/progress`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer e2e-stu' },
            body: JSON.stringify({ completedLessonId: 'course_4_lesson_1', lastLessonId: 'course_4_lesson_1', timestamp: 45 }),
        });
        assert.equal(progRes.status, 200);
        assert.equal((await progRes.json()).data.progressPercent, 50);

        // 5. Submit quiz for course_4 (all 3 answers index 1 -> 100%)
        const quizRes = await fetch(`${baseUrl}/api/quizzes/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer e2e-stu' },
            body: JSON.stringify({ courseId: 'course_4', answers: { q1: 1, q2: 1, q3: 1 } }),
        });
        assert.equal(quizRes.status, 200);
        const quizJson = await quizRes.json();
        assert.equal(quizJson.data.score, 100);
        assert.equal(quizJson.data.passed, true);

        // 6. Request certificate -> Admin unlocks -> Student downloads PDF -> Public verify succeeds
        const reqCert = await fetch(`${baseUrl}/api/certificates/request`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer e2e-stu' },
            body: JSON.stringify({ courseId: 'course_4' }),
        });
        assert.equal(reqCert.status, 201);
        certId = (await reqCert.json()).certificateId;

        const unlockCert = await fetch(`${baseUrl}/api/certificates/${encodeURIComponent(certId)}/unlock`, {
            method: 'POST',
            headers: { Authorization: 'Bearer e2e-adm' },
        });
        assert.equal(unlockCert.status, 200);

        const dlCert = await fetch(`${baseUrl}/api/certificates/${encodeURIComponent(certId)}/download`, {
            headers: { Authorization: 'Bearer e2e-stu' },
        });
        assert.equal(dlCert.status, 200);
        assert.match(dlCert.headers.get('content-type') || '', /pdf/i);

        const verifyCert = await fetch(`${baseUrl}/api/certificates/verify/${encodeURIComponent(certId)}`);
        assert.equal(verifyCert.status, 200);
        const verJson = await verifyCert.json();
        assert.equal(verJson.verified, true);
        assert.equal(verJson.data.courseName, 'Git, REST APIs & Cloud Launchpad');
    } finally {
        if (certId) {
            try {
                const pdfPath = require('../services/certificateGenerator').getCertificateOutputPath(certId);
                if (fs.existsSync(pdfPath)) fs.unlinkSync(pdfPath);
            } catch (_) {}
        }
        server.close();
        resetAdapters();
        resetSeedState();
    }
});

test('Legacy Firestore compatibility normalizes string courses, falls back to users without duplication, respects payment hold & live room membership', async () => {
    resetSeedState();
    const prevSkipSeed = process.env.SKIP_STARTER_SEED;
    process.env.SKIP_STARTER_SEED = 'true';

    const mockDb = createMockFirestore();
    const mockAuth = createMockAuth({
        'leg-tok': { uid: 'uid_legacy_1', email: 'legacy@skilltrix.dev', name: 'Legacy Learner' },
    });

    await mockDb.collection('courses').doc('legacy_c1').set({
        title: 'Legacy Full Stack',
        description: 'Existing production shape',
        category: 'Web Development',
        instructor: 'SkillTrix',
        theme: 'bg-indigo',
        status: 'Published',
        price: '899',
        rating: '4.7',
        reviewsCnt: '15',
        enrolled: 22,
        syllabusLink: 'https://example.com/syllabus.pdf',
        googleMeetLink: 'https://meet.google.com/abc-defg-hij',
    });

    await mockDb.collection('users').doc('uid_legacy_1').set({
        uid: 'uid_legacy_1',
        name: 'Legacy Learner',
        email: 'legacy@skilltrix.dev',
        phone: '+91 9000011111',
        role: 'student',
        myReferralCode: 'LEG999',
        appliedReferral: null,
    });

    await mockDb.collection('users').doc('uid_modern_2').set({
        uid: 'uid_modern_2',
        name: 'Modern Duplicate',
        email: 'modern@skilltrix.dev',
        role: 'student',
    });
    await mockDb.collection('students').doc('uid_modern_2').set({
        uid: 'uid_modern_2',
        displayName: 'Modern User',
        email: 'modern@skilltrix.dev',
        role: 'student',
        enrolledCourses: ['legacy_c1'],
        certificates: [],
    });

    setTestAdapters({ db: mockDb, auth: mockAuth });

    const courseModel = require('../../database/courses/courseModel');
    const studentModel = require('../../database/students/studentProfile');
    const { isAuthorizedForRoom } = require('../services/socketHandler');

    const { server } = createServerApp({
        NODE_ENV: 'development',
        CORS_ORIGINS: 'http://localhost:5051',
        ALLOW_DEMO_PAYMENTS: 'false',
        ALLOW_PAYMENT_HOLD_ENROLL: 'false',
    });
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
        const list = await courseModel.getAllCourses({ includeDrafts: true });
        assert.equal(list.length, 1);
        assert.equal(list[0].price, 899);
        assert.equal(typeof list[0].price, 'number');
        assert.equal(list[0].rating, 4.7);
        assert.equal(list[0].reviewsCnt, 15);
        assert.equal(list[0].enrolled, 22);
        assert.deepEqual(list[0].modules, []);
        assert.equal(list[0].syllabusLink, 'https://example.com/syllabus.pdf');

        // SKIP_STARTER_SEED=true prevents starter courses (like course_4) from being auto-seeded
        const coursesApi = await fetch(`${baseUrl}/api/courses`);
        assert.equal(coursesApi.status, 200);
        const coursesJson = await coursesApi.json();
        assert.equal(coursesJson.data.length, 1);
        assert.equal(coursesJson.data[0].id, 'legacy_c1');

        const legacyProfile = await studentModel.getStudentProfile('uid_legacy_1');
        assert.equal(legacyProfile.displayName, 'Legacy Learner');
        assert.equal(legacyProfile.myReferralCode, 'LEG999');
        assert.equal(legacyProfile.legacyUsersSource, true);
        assert.deepEqual(legacyProfile.enrolledCourses, []);

        const refMatch = await studentModel.getStudentByReferralCode('LEG999');
        assert.equal(refMatch.uid, 'uid_legacy_1');

        const allMerged = await studentModel.getAllStudents();
        assert.equal(allMerged.length, 2);

        // Payments remain disabled while on hold
        const payCfg = await fetch(`${baseUrl}/api/payments/config`);
        assert.equal(payCfg.status, 200);
        const payCfgJson = await payCfg.json();
        assert.equal(payCfgJson.data.available, false);
        assert.equal(payCfgJson.data.demoMode, false);
        assert.equal(payCfgJson.data.mode, 'unconfigured');

        // Live room membership authorization
        assert.equal(await isAuthorizedForRoom({ uid: 'uid_legacy_1', role: 'student', enrolledCourses: [] }, 'general'), true);
        assert.equal(await isAuthorizedForRoom({ uid: 'uid_legacy_1', role: 'student', enrolledCourses: [] }, 'legacy_c1'), false);
        assert.equal(await isAuthorizedForRoom({ uid: 'uid_modern_2', role: 'student', enrolledCourses: [] }, 'legacy_c1'), true);
        assert.equal(await isAuthorizedForRoom({ uid: 'uid_admin', role: 'admin', enrolledCourses: [] }, 'legacy_c1'), true);
    } finally {
        if (prevSkipSeed === undefined) delete process.env.SKIP_STARTER_SEED;
        else process.env.SKIP_STARTER_SEED = prevSkipSeed;
        server.close();
        resetAdapters();
        resetSeedState();
    }
});
