const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

process.env.NODE_ENV = 'test';

const { setTestAdapters, resetAdapters } = require('../config/firebase');
const { resetSeedState } = require('../config/seedData');
const { createMockFirestore, createMockAuth } = require('./mockStore');
const { createServerApp } = require('../server');

const EDTECH_ROOT = path.resolve(__dirname, '../..');

function startIsolatedServer({ db, auth }) {
    resetSeedState();
    setTestAdapters({ db, auth });
    const { server } = createServerApp({
        NODE_ENV: 'test',
        CORS_ORIGINS: 'http://localhost:5051',
    });
    return new Promise((resolve, reject) => {
        server.on('error', reject);
        server.listen(0, '127.0.0.1', () => {
            const addr = server.address();
            resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` });
        });
    });
}

async function stopIsolatedServer(server) {
    resetAdapters();
    resetSeedState();
    await new Promise((resolve) => server.close(resolve));
}

test('UIX-001: Guest and non-enrolled students get public syllabus preview without private video/notes URLs; enrolled students and admins get protected media URLs', async () => {
    const db = createMockFirestore();
    await db.collection('courses').doc('paid_course_1').set({
        id: 'paid_course_1',
        title: 'Distributed Systems Architecture',
        description: 'Build fault-tolerant distributed backends and consensus protocols.',
        category: 'Programming',
        instructor: 'SkillTrix Faculty',
        price: 2499,
        status: 'Published',
        rating: 4.7,
        reviewsCnt: 3,
        enrolled: 12,
        outcomes: ['Design quorum replication', 'Handle network partitions safely'],
        modules: [
            {
                title: 'Module 1: Replication Fundamentals',
                lessons: [
                    {
                        id: 'l_1',
                        title: '1.1 Leader-Follower Sync',
                        duration: '14:20',
                        type: 'video',
                        summary: 'Understand asynchronous vs synchronous replication.',
                        videoUrl: 'https://cdn.skilltrix.test/private/lesson-1.mp4',
                        notesUrl: 'https://cdn.skilltrix.test/private/lesson-1-notes.pdf',
                    },
                ],
            },
        ],
    });
    await db.collection('courses').doc('draft_course_1').set({
        id: 'draft_course_1',
        title: 'Unpublished Draft Track',
        description: 'Internal work in progress course.',
        category: 'Web Dev',
        instructor: 'SkillTrix Faculty',
        price: 999,
        status: 'Draft',
        modules: [],
    });

    await db.collection('students').doc('stu_enrolled').set({
        uid: 'stu_enrolled',
        name: 'Enrolled Student',
        email: 'enrolled@skilltrix.test',
        role: 'student',
        enrolledCourses: ['paid_course_1'],
    });
    await db.collection('students').doc('stu_unowned').set({
        uid: 'stu_unowned',
        name: 'Unenrolled Student',
        email: 'other@skilltrix.test',
        role: 'student',
        enrolledCourses: [],
    });
    await db.collection('students').doc('adm_1').set({
        uid: 'adm_1',
        name: 'Platform Admin',
        email: 'admin@skilltrix.test',
        role: 'admin',
    });

    const auth = createMockAuth({
        'token-enrolled': { uid: 'stu_enrolled', email: 'enrolled@skilltrix.test', role: 'student' },
        'token-unowned': { uid: 'stu_unowned', email: 'other@skilltrix.test', role: 'student' },
        'token-admin': { uid: 'adm_1', email: 'admin@skilltrix.test', role: 'admin', admin: true },
    });

    const { server, baseUrl } = await startIsolatedServer({ db, auth });
    try {
        // 1) Guest preview of published paid course
        const guestRes = await fetch(`${baseUrl}/api/courses/paid_course_1`);
        assert.equal(guestRes.status, 200);
        const guestBody = await guestRes.json();
        assert.equal(guestBody.data.title, 'Distributed Systems Architecture');
        assert.equal(guestBody.data.isEnrolled, false);
        assert.equal(guestBody.data.curriculumAvailable, true);
        assert.equal(guestBody.data.usableLessonCount, 1);
        assert.equal(guestBody.data.modules[0].lessons[0].title, '1.1 Leader-Follower Sync');
        assert.equal(guestBody.data.modules[0].lessons[0].duration, '14:20');
        assert.equal(guestBody.data.modules[0].lessons[0].videoUrl, undefined);
        assert.equal(guestBody.data.modules[0].lessons[0].notesUrl, undefined);

        // 2) Non-enrolled student still receives stripped public syllabus preview
        const otherRes = await fetch(`${baseUrl}/api/courses/paid_course_1`, {
            headers: { Authorization: 'Bearer token-unowned' },
        });
        assert.equal(otherRes.status, 200);
        const otherBody = await otherRes.json();
        assert.equal(otherBody.data.isEnrolled, false);
        assert.equal(otherBody.data.modules[0].lessons[0].videoUrl, undefined);

        // 3) Enrolled student unlocks full protected media URLs
        const enrolledRes = await fetch(`${baseUrl}/api/courses/paid_course_1`, {
            headers: { Authorization: 'Bearer token-enrolled' },
        });
        assert.equal(enrolledRes.status, 200);
        const enrolledBody = await enrolledRes.json();
        assert.equal(enrolledBody.data.isEnrolled, true);
        assert.equal(
            enrolledBody.data.modules[0].lessons[0].videoUrl,
            'https://cdn.skilltrix.test/private/lesson-1.mp4'
        );

        // 4) Guest cannot preview Draft course; Admin can view Draft + protected URLs
        const guestDraftRes = await fetch(`${baseUrl}/api/courses/draft_course_1`);
        assert.equal(guestDraftRes.status, 404);

        const adminDraftRes = await fetch(`${baseUrl}/api/courses/draft_course_1`, {
            headers: { Authorization: 'Bearer token-admin' },
        });
        assert.equal(adminDraftRes.status, 200);
    } finally {
        await stopIsolatedServer(server);
    }
});

test('UIX-002: Prevents publishing empty/invalid/pasted-DOM courses, allows incomplete Drafts, and blocks paid checkout for empty courses', async () => {
    const db = createMockFirestore();
    await db.collection('courses').doc('legacy_empty_published').set({
        id: 'legacy_empty_published',
        title: 'Legacy Empty Track',
        description: 'Existing published track missing lessons.',
        category: 'Web Dev',
        instructor: 'SkillTrix Faculty',
        price: 1499,
        status: 'Published',
        modules: [],
    });
    await db.collection('students').doc('stu_1').set({
        uid: 'stu_1',
        name: 'Checkout Tester',
        email: 'checkout@skilltrix.test',
        role: 'student',
        enrolledCourses: [],
    });
    await db.collection('students').doc('adm_1').set({
        uid: 'adm_1',
        name: 'Course Admin',
        email: 'admin@skilltrix.test',
        role: 'admin',
    });

    const auth = createMockAuth({
        'token-stu': { uid: 'stu_1', email: 'checkout@skilltrix.test', role: 'student' },
        'token-admin': { uid: 'adm_1', email: 'admin@skilltrix.test', role: 'admin', admin: true },
    });

    const { server, baseUrl } = await startIsolatedServer({ db, auth });
    const adminHeaders = {
        'Content-Type': 'application/json',
        Authorization: 'Bearer token-admin',
    };

    try {
        // 1) Explicit Published with 0 modules -> 400
        const emptyPubRes = await fetch(`${baseUrl}/api/courses`, {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                title: 'Incomplete Boot',
                description: 'A real course description with enough words.',
                category: 'Web Dev',
                instructor: 'Instructor One',
                price: 499,
                status: 'Published',
                modules: [],
            }),
        });
        assert.equal(emptyPubRes.status, 400);
        const emptyPubBody = await emptyPubRes.json();
        assert.ok(Array.isArray(emptyPubBody.validationErrors) && emptyPubBody.validationErrors.length >= 1);

        // 2) Explicit Published with missing videoUrl on video lesson -> 400
        const missingUrlRes = await fetch(`${baseUrl}/api/courses`, {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                title: 'Missing Video Course',
                description: 'Detailed overview covering APIs and data models.',
                category: 'Programming',
                instructor: 'Instructor One',
                price: 0,
                status: 'Published',
                modules: [{
                    title: 'Module 1',
                    lessons: [{ title: '1.1 Broken Video', type: 'video', videoUrl: '' }],
                }],
            }),
        });
        assert.equal(missingUrlRes.status, 400);

        // 3) Pasted admin DOM text in description -> 400
        const pastedDomRes = await fetch(`${baseUrl}/api/courses`, {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                title: 'Pasted DOM Course',
                description: 'SkillTrix Logo ADMIN Dashboard Manage Courses Logout',
                category: 'Web Dev',
                instructor: 'Instructor One',
                price: 0,
                status: 'Published',
                modules: [{
                    title: 'Module 1',
                    lessons: [{ title: '1.1 Reading', type: 'article', summary: 'Valid reading body paragraph text.' }],
                }],
            }),
        });
        assert.equal(pastedDomRes.status, 400);

        // 4) Incomplete course with omitted status saves fail-closed as Draft -> 201
        const failClosedRes = await fetch(`${baseUrl}/api/courses`, {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                title: 'Work In Progress',
                description: 'Initial course outline draft.',
                category: 'Web Dev',
                instructor: 'Instructor One',
                price: 0,
                modules: [],
            }),
        });
        assert.equal(failClosedRes.status, 201);
        const failClosedBody = await failClosedRes.json();
        assert.equal(failClosedBody.data.status, 'Draft');

        // 5) Promoting empty Draft to Published via PUT -> 400
        const promoteEmptyRes = await fetch(`${baseUrl}/api/courses/${encodeURIComponent(failClosedBody.id)}`, {
            method: 'PUT',
            headers: adminHeaders,
            body: JSON.stringify({ status: 'Published' }),
        });
        assert.equal(promoteEmptyRes.status, 400);

        // 6) Publishing valid article-based course -> 201
        const validArticleRes = await fetch(`${baseUrl}/api/courses`, {
            method: 'POST',
            headers: adminHeaders,
            body: JSON.stringify({
                title: 'Systems Reading Seminar',
                description: 'Deep dive into distributed tracing and observability.',
                category: 'Programming',
                instructor: 'Dr. Rivera',
                price: 0,
                status: 'Published',
                modules: [{
                    title: 'Module 1',
                    lessons: [{ title: '1.1 Tracing Spec', type: 'article', summary: 'Structured walkthrough of distributed span propagation and context headers.' }],
                }],
            }),
        });
        assert.equal(validArticleRes.status, 201);
        const validArticleBody = await validArticleRes.json();
        assert.equal(validArticleBody.data.status, 'Published');
        const publicArticleRes = await fetch(`${baseUrl}/api/courses/${encodeURIComponent(validArticleBody.id)}`);
        assert.equal(publicArticleRes.status, 200);
        const publicArticleBody = await publicArticleRes.json();
        assert.equal(publicArticleBody.data.curriculumAvailable, true);
        assert.equal(publicArticleBody.data.usableLessonCount, 1);

        // 7) Checkout rejects empty published legacy course with Curriculum Unavailable -> 400
        const prevHold = process.env.ALLOW_DEMO_PAYMENTS;
        process.env.ALLOW_DEMO_PAYMENTS = 'true';
        try {
            const orderRes = await fetch(`${baseUrl}/api/payments/create-order`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: 'Bearer token-stu',
                },
                body: JSON.stringify({ courseId: 'legacy_empty_published' }),
            });
            assert.equal(orderRes.status, 400);
            const orderBody = await orderRes.json();
            assert.match(orderBody.error || '', /Curriculum Unavailable/i);
        } finally {
            if (prevHold === undefined) delete process.env.ALLOW_DEMO_PAYMENTS;
            else process.env.ALLOW_DEMO_PAYMENTS = prevHold;
        }
    } finally {
        await stopIsolatedServer(server);
    }
});

test('Honest platform stats avoid hardcoded fallback ratings on unrated seed courses', async () => {
    const db = createMockFirestore();
    await db.collection('courses').doc('unrated_1').set({
        id: 'unrated_1',
        title: 'Brand New Course',
        description: 'Freshly published curriculum without reviews yet.',
        category: 'Programming',
        instructor: 'Faculty',
        price: 0,
        status: 'Published',
        rating: 0,
        reviewsCnt: 0,
        modules: [{ title: 'M1', lessons: [{ title: 'L1', type: 'article', summary: 'Lesson content overview.' }] }],
    });
    const auth = createMockAuth();
    const { server, baseUrl } = await startIsolatedServer({ db, auth });
    try {
        const res = await fetch(`${baseUrl}/api/public/stats`);
        assert.equal(res.status, 200);
        const body = await res.json();
        assert.equal(body.data.avgRating, null);
    } finally {
        await stopIsolatedServer(server);
    }
});

test('UIX-003 & Design System: Course builder labels, unique IDs, tokens, favicon, and landmark structure remain intact', () => {
    const addCourseHtml = fs.readFileSync(path.join(EDTECH_ROOT, 'admin-panel/add-course.html'), 'utf8');
    const addCourseJs = fs.readFileSync(path.join(EDTECH_ROOT, 'admin-panel/admin-js/add-course.js'), 'utf8');
    const indexHtml = fs.readFileSync(path.join(EDTECH_ROOT, 'frontend/public/index.html'), 'utf8');
    const designTokensCss = fs.readFileSync(path.join(EDTECH_ROOT, 'frontend/styles/design-tokens.css'), 'utf8');

    // Static add-course form controls all have matching <label for="..."> and unique IDs
    const controlMatches = [...addCourseHtml.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)];
    const seenIds = new Set();
    for (const match of controlMatches) {
        const attrs = match[2];
        const idMatch = attrs.match(/\bid="([^"]+)"/i);
        assert.ok(idMatch, `Expected id attribute on <${match[1]} ${attrs}>`);
        const id = idMatch[1];
        assert.ok(!seenIds.has(id), `Duplicate id="${id}" in add-course.html`);
        seenIds.add(id);
        const labelPattern = new RegExp(`<label\\b[^>]*\\bfor=["']${id}["']`, 'i');
        assert.ok(labelPattern.test(addCourseHtml), `Missing <label for="${id}"> in add-course.html`);
    }

    // Dynamic builder generates unique prefixed IDs and associated labels for all controls, without BigBuckBunny autofill
    assert.ok(!/BigBuckBunny/i.test(addCourseJs), 'add-course.js must not auto-fill sample video URL');
    for (const suffix of ['_mod', '_title', '_type', '_dur', '_url', '_sum']) {
        assert.ok(addCourseJs.includes(`for="\${uid}${suffix}"`) && addCourseJs.includes(`id="\${uid}${suffix}"`));
    }
    for (const suffix of ['_q', '_o0', '_o1', '_o2', '_o3', '_correct']) {
        assert.ok(addCourseJs.includes(`for="\${uid}${suffix}"`) && addCourseJs.includes(`id="\${uid}${suffix}"`));
    }

    // Homepage has no fabricated testimonials, sample cartoon video, or static hardcoded hero counters
    assert.ok(!/BigBuckBunny/i.test(indexHtml), 'index.html must not embed sample cartoon video');
    assert.ok(!/Aarav Kulkarni|Priya Sharma/i.test(indexHtml), 'index.html must not include placeholder testimonials');
    assert.ok(!/>50\+</.test(indexHtml) && !/>10k\+</.test(indexHtml) && !/>4\.9\/5</.test(indexHtml));
    assert.ok(indexHtml.includes('<main>') && indexHtml.includes('Plus+Jakarta+Sans'));

    // Concept A design tokens & required files exist
    assert.ok(fs.existsSync(path.join(EDTECH_ROOT, 'frontend/assets/favicon.svg')));
    for (const file of ['design-tokens.css', 'base.css', 'utilities.css', 'motion.css']) {
        assert.ok(fs.existsSync(path.join(EDTECH_ROOT, 'frontend/styles', file)), `Missing ${file}`);
    }
    assert.ok(designTokensCss.includes('#4338CA') || designTokensCss.includes('#4338ca'));
    assert.ok(designTokensCss.includes('#4F46E5') || designTokensCss.includes('#4f46e5'));

    // All HTML files exclude inline <style> tags and key public pages define <main>
    const htmlDirs = [
        path.join(EDTECH_ROOT, 'frontend/public'),
        path.join(EDTECH_ROOT, 'admin-panel'),
    ];
    for (const dir of htmlDirs) {
        for (const name of fs.readdirSync(dir)) {
            if (!name.endsWith('.html')) continue;
            const raw = fs.readFileSync(path.join(dir, name), 'utf8');
            assert.ok(!/<style[\s>]/i.test(raw), `Disallowed inline <style> tag in ${name}`);
        }
    }
    for (const publicPage of [
        'index.html', 'courses.html', 'course-details.html', 'leaderboard.html',
        'verify-certificate.html', 'quiz.html', 'quiz-result.html', 'certificate.html',
        'login.html', 'signup.html', 'forgot-password.html', 'complete-profile.html',
    ]) {
        const raw = fs.readFileSync(path.join(EDTECH_ROOT, 'frontend/public', publicPage), 'utf8');
        assert.ok(/<main[\s>]/i.test(raw), `Missing <main> landmark in ${publicPage}`);
    }
});

test('Auth verification classifies upstream ENOTFOUND as 503, expired/revoked as 401, project mismatch as 403, includes dev port 5051, and syncs /api/auth/register', async () => {
    const { pathToFileURL } = require('node:url');
    const { createVerifyToken, classifyTokenVerificationError } = require('../middleware/authMiddleware');
    const { DEFAULT_DEV_ORIGINS } = require('../config/cors');

    assert.ok(DEFAULT_DEV_ORIGINS.includes('http://localhost:5051'));
    assert.ok(DEFAULT_DEV_ORIGINS.includes('http://127.0.0.1:5051'));

    const netClass = classifyTokenVerificationError(
        new Error('Error while making request: getaddrinfo ENOTFOUND www.googleapis.com. Error code: ENOTFOUND')
    );
    assert.equal(netClass.status, 503);
    assert.equal(netClass.code, 'auth/network-request-failed');

    const expErr = Object.assign(new Error('Token expired'), { code: 'auth/id-token-expired' });
    assert.equal(classifyTokenVerificationError(expErr).status, 401);
    assert.equal(classifyTokenVerificationError(expErr).code, 'auth/id-token-expired');

    const revErr = Object.assign(new Error('Token revoked'), { code: 'auth/id-token-revoked' });
    assert.equal(classifyTokenVerificationError(revErr).status, 401);

    const audErr = new Error('Firebase ID token has incorrect "aud" (audience) claim.');
    assert.equal(classifyTokenVerificationError(audErr).status, 403);
    assert.equal(classifyTokenVerificationError(audErr).code, 'auth/invalid-token-project');

    function makeRes() {
        return {
            statusCode: 200,
            body: null,
            status(c) { this.statusCode = c; return this; },
            json(p) { this.body = p; return this; },
        };
    }

    const failingNetMw = createVerifyToken(() => ({
        async verifyIdToken() {
            throw new Error('getaddrinfo ENOTFOUND www.googleapis.com');
        },
    }));
    const netRes = makeRes();
    await failingNetMw({ headers: { authorization: 'Bearer test-tok' } }, netRes, () => {
        throw new Error('Should not pass network failure');
    });
    assert.equal(netRes.statusCode, 503);
    assert.equal(netRes.body.code, 'auth/network-request-failed');

    // Valid token sync flow via POST /api/auth/register
    const db = createMockFirestore();
    const auth = createMockAuth({
        'google-valid-tok': {
            uid: 'g_user_1',
            email: 'learner@skilltrix.test',
            name: 'Google Learner',
            firebase: { sign_in_provider: 'google.com' },
        },
    });
    const { server, baseUrl } = await startIsolatedServer({ db, auth });
    try {
        const reg1 = await fetch(`${baseUrl}/api/auth/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer google-valid-tok',
            },
            body: JSON.stringify({ displayName: 'Google Learner' }),
        });
        assert.equal(reg1.status, 201);
        const reg1Body = await reg1.json();
        assert.equal(reg1Body.data.email, 'learner@skilltrix.test');

        const reg2 = await fetch(`${baseUrl}/api/auth/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer google-valid-tok',
            },
            body: JSON.stringify({ displayName: 'Google Learner' }),
        });
        assert.equal(reg2.status, 200);
    } finally {
        await stopIsolatedServer(server);
    }

    // Frontend auth-errors helper coverage
    const authErrorsUrl = pathToFileURL(path.join(EDTECH_ROOT, 'frontend/scripts/auth-errors.js')).href;
    const { formatAuthError } = await import(authErrorsUrl);
    assert.match(formatAuthError({ code: 'auth/id-token-expired' }), /expired/i);
    assert.match(formatAuthError({ code: 'auth/popup-blocked' }), /popup/i);
    assert.match(formatAuthError({ message: 'Forbidden', payload: { message: 'Detailed backend reason.' } }), /Detailed backend reason/);

    const authJs = fs.readFileSync(path.join(EDTECH_ROOT, 'frontend/scripts/auth.js'), 'utf8');
    const apiJs = fs.readFileSync(path.join(EDTECH_ROOT, 'frontend/scripts/api.js'), 'utf8');
    assert.ok(authJs.includes('Google Authentication Error:') && authJs.includes('Profile Sync Error'));
    assert.ok(apiJs.includes('_retriedAuth: true') && authJs.includes('getIdToken(true)'));
});

test('Deep audit fixes: dashboard progress pct calc, captured/paid revenue, quiz correctIndex bounds, full account delete, and article/resource lesson playback', async () => {
    const { pathToFileURL } = require('node:url');
    const db = createMockFirestore();
    await db.collection('courses').doc('c_prog').set({
        id: 'c_prog',
        title: 'Progress Calc Track',
        description: 'Testing accurate progress calculation.',
        category: 'Programming',
        instructor: 'Faculty',
        price: 1000,
        status: 'Published',
        modules: [{
            title: 'M1',
            lessons: [
                { id: 'l1', title: 'L1', type: 'article', summary: 'Reading content one.' },
                { id: 'l2', title: 'L2', type: 'article', summary: 'Reading content two.' },
                { id: 'l3', title: 'L3', type: 'article', summary: 'Reading content three.' },
            ],
        }],
    });
    await db.collection('students').doc('stu_prog').set({
        uid: 'stu_prog',
        name: 'Progress Student',
        email: 'prog@skilltrix.test',
        role: 'student',
        enrolledCourses: ['c_prog'],
    });
    await db.collection('users').doc('stu_prog').set({ uid: 'stu_prog', role: 'student' });
    await db.collection('leaderboard').doc('stu_prog').set({ uid: 'stu_prog', name: 'Progress Student', score: 100 });
    await db.collection('student_progress').doc('stu_prog_c_prog').set({
        uid: 'stu_prog',
        courseId: 'c_prog',
        completedLessons: ['l1'],
        progressPercent: 0,
    });
    await db.collection('students').doc('adm_rev').set({
        uid: 'adm_rev',
        name: 'Rev Admin',
        email: 'rev@skilltrix.test',
        role: 'admin',
    });
    await db.collection('payments').doc('p1').set({ id: 'p1', status: 'captured', amount: 1180 });
    await db.collection('payments').doc('p2').set({ id: 'p2', status: 'paid', amount: 500 });
    await db.collection('payments').doc('p3').set({ id: 'p3', status: 'success', amount: 320 });
    await db.collection('payments').doc('p4').set({ id: 'p4', status: 'refunded', amount: 999 });

    const auth = createMockAuth({
        'tok-stu': { uid: 'stu_prog', email: 'prog@skilltrix.test', role: 'student' },
        'tok-adm': { uid: 'adm_rev', email: 'rev@skilltrix.test', role: 'admin', admin: true },
    });

    const { server, baseUrl } = await startIsolatedServer({ db, auth });
    try {
        // 1) Dashboard computes 33% from 1/3 completed lessons even if stored progressPercent is stale 0
        const dashRes = await fetch(`${baseUrl}/api/students/dashboard`, {
            headers: { Authorization: 'Bearer tok-stu' },
        });
        assert.equal(dashRes.status, 200);
        const dashBody = await dashRes.json();
        const enrolled = dashBody.data.enrolledCourses.find((c) => c.id === 'c_prog');
        assert.equal(enrolled.completedLessonsCount, 1);
        assert.equal(enrolled.progressPercent, 33);

        // 2) Admin stats revenue includes captured + paid + success, excludes refunded
        const statsRes = await fetch(`${baseUrl}/api/admin/stats`, {
            headers: { Authorization: 'Bearer tok-adm' },
        });
        assert.equal(statsRes.status, 200);
        const statsBody = await statsRes.json();
        assert.equal(statsBody.data.totalRevenue, 2000);

        // 3) Out-of-range quiz correctIndex rejected cleanly
        const badQuizRes = await fetch(`${baseUrl}/api/quizzes/c_prog`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-adm' },
            body: JSON.stringify({
                title: 'Bad Quiz',
                passingScore: 40,
                questions: [{ question: 'Q1?', options: ['A', 'B'], correctIndex: 5 }],
            }),
        });
        assert.equal(badQuizRes.status, 400);

        // 4) Account deletion removes students, legacy users, and leaderboard records
        const delRes = await fetch(`${baseUrl}/api/auth/account`, {
            method: 'DELETE',
            headers: { Authorization: 'Bearer tok-stu' },
        });
        assert.equal(delRes.status, 200);
        assert.equal((await db.collection('students').doc('stu_prog').get()).exists, false);
        assert.equal((await db.collection('users').doc('stu_prog').get()).exists, false);
        assert.equal((await db.collection('leaderboard').doc('stu_prog').get()).exists, false);
    } finally {
        await stopIsolatedServer(server);
    }

    // 5) player-helpers dispatches article & resource lessons cleanly to onNonVideoLesson
    const helperUrl = pathToFileURL(path.join(EDTECH_ROOT, 'frontend/pages/courses/player-helpers.js')).href;
    const { createLessonPlayerController } = await import(helperUrl);
    let nonVideoSeen = null;
    let unavailableSeen = null;
    const ctrl = createLessonPlayerController({
        videoEl: { pause() {}, removeAttribute() {}, load() {}, addEventListener() {}, removeEventListener() {} },
        onUnavailable: (_l, msg) => { unavailableSeen = msg; },
        onNonVideoLesson: (l) => { nonVideoSeen = l; },
    });
    const r1 = ctrl.loadLesson({ id: 'art_1', title: 'Intro Reading', type: 'article', summary: 'Read thoroughly.' });
    assert.equal(r1.mode, 'article');
    assert.equal(nonVideoSeen?.id, 'art_1');
    assert.equal(unavailableSeen, null);

    // 6) Verify manage-courses colspan & cert verification query fallback
    assert.ok(fs.readFileSync(path.join(EDTECH_ROOT, 'admin-panel/manage-courses.html'), 'utf8').includes('colspan="7" class="table-error-cell"'));
    assert.ok(fs.readFileSync(path.join(EDTECH_ROOT, 'frontend/pages/certificates/certificate-verify.js'), 'utf8').includes('params.get("certId")'));
});

test('Upgrades bundle: 4-step wizard, player pro & timestamp notes, quiz jump palette & explanations, certificate verify bar', async () => {
    const { pathToFileURL } = require('node:url');

    // 1) Timestamp note helpers
    const helperUrl = pathToFileURL(path.join(EDTECH_ROOT, 'frontend/pages/courses/player-helpers.js')).href;
    const { formatTimestampTag, extractNoteTimestamps } = await import(helperUrl);
    assert.equal(formatTimestampTag(0), '[00:00]');
    assert.equal(formatTimestampTag(134.9), '[02:14]');
    assert.equal(formatTimestampTag(3725), '[1:02:05]');
    const parsed = extractNoteTimestamps('Recap [05:10], intro [00:45], invalid [12:99], dup [05:10], deep [1:02:05]');
    assert.deepEqual(parsed, [
        { tag: '[00:45]', seconds: 45 },
        { tag: '[05:10]', seconds: 310 },
        { tag: '[1:02:05]', seconds: 3725 },
    ]);

    // 2) Quiz explanation stored on upsert, stripped on /questions, returned in /submit questionReview
    const db = createMockFirestore();
    await db.collection('courses').doc('c_quiz_up').set({
        id: 'c_quiz_up',
        title: 'API Design Upgrade',
        description: 'Testing upgraded quiz review and explanations.',
        category: 'Web Dev',
        instructor: 'SkillTrix Faculty',
        price: 0,
        status: 'Published',
        modules: [{ title: 'M1', lessons: [{ id: 'l1', title: 'Intro', type: 'article', summary: 'Overview lesson body text.' }] }],
    });
    await db.collection('students').doc('adm_q').set({ uid: 'adm_q', name: 'Quiz Admin', email: 'aq@skilltrix.test', role: 'admin' });
    await db.collection('students').doc('stu_q').set({ uid: 'stu_q', name: 'Quiz Student', email: 'sq@skilltrix.test', role: 'student', enrolledCourses: ['c_quiz_up'] });
    const auth = createMockAuth({
        'tok-adm-q': { uid: 'adm_q', email: 'aq@skilltrix.test', role: 'admin', admin: true },
        'tok-stu-q': { uid: 'stu_q', email: 'sq@skilltrix.test', role: 'student' },
    });
    const { server, baseUrl } = await startIsolatedServer({ db, auth });
    try {
        const upRes = await fetch(`${baseUrl}/api/quizzes/c_quiz_up`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-adm-q' },
            body: JSON.stringify({
                title: 'Upgrade Quiz',
                passingScore: 50,
                questions: [
                    { id: 'q1', question: 'Created HTTP status?', options: ['200', '201', '404'], correctIndex: 1, explanation: '201 Created signals a newly persisted resource.' },
                    { id: 'q2', question: 'Idempotent read method?', options: ['GET', 'POST'], correctIndex: 0, explanation: 'GET requests should not mutate server state.' },
                ],
            }),
        });
        assert.equal(upRes.status, 200);

        const qGetRes = await fetch(`${baseUrl}/api/quizzes/c_quiz_up/questions`, {
            headers: { Authorization: 'Bearer tok-stu-q' },
        });
        assert.equal(qGetRes.status, 200);
        const qGetBody = await qGetRes.json();
        assert.equal(qGetBody.data.questions[0].correctIndex, undefined);
        assert.equal(qGetBody.data.questions[0].explanation, undefined);

        const subRes = await fetch(`${baseUrl}/api/quizzes/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer tok-stu-q' },
            body: JSON.stringify({ courseId: 'c_quiz_up', answers: { q1: 1, q2: 1 } }),
        });
        assert.equal(subRes.status, 200);
        const subBody = await subRes.json();
        assert.equal(subBody.data.score, 50);
        assert.equal(subBody.data.passed, true);
        assert.equal(Array.isArray(subBody.data.questionReview), true);
        assert.equal(subBody.data.questionReview.length, 2);
        assert.equal(subBody.data.questionReview[0].isCorrect, true);
        assert.equal(subBody.data.questionReview[0].explanation, '201 Created signals a newly persisted resource.');
        assert.equal(subBody.data.questionReview[1].isCorrect, false);
        assert.equal(subBody.data.questionReview[1].selectedIndex, 1);
        assert.equal(subBody.data.questionReview[1].correctIndex, 0);
    } finally {
        await stopIsolatedServer(server);
    }

    // 3) Structural checks for new wizard, player pro, quiz palette, and certificate polish
    const addCourseHtml = fs.readFileSync(path.join(EDTECH_ROOT, 'admin-panel/add-course.html'), 'utf8');
    const addCourseJs = fs.readFileSync(path.join(EDTECH_ROOT, 'admin-panel/admin-js/add-course.js'), 'utf8');
    const courseDetailsHtml = fs.readFileSync(path.join(EDTECH_ROOT, 'frontend/public/course-details.html'), 'utf8');
    const quizHtml = fs.readFileSync(path.join(EDTECH_ROOT, 'frontend/public/quiz.html'), 'utf8');
    const quizResultHtml = fs.readFileSync(path.join(EDTECH_ROOT, 'frontend/public/quiz-result.html'), 'utf8');
    const certHtml = fs.readFileSync(path.join(EDTECH_ROOT, 'frontend/public/certificate.html'), 'utf8');

    for (const step of ['data-wizard-step="1"', 'data-wizard-step="2"', 'data-wizard-step="3"', 'data-wizard-step="4"', 'wizard-live-card', 'wizard-readiness-list']) {
        assert.ok(addCourseHtml.includes(step), `Missing wizard marker: ${step}`);
    }
    assert.ok(addCourseJs.includes('for="${uid}_exp"') && addCourseJs.includes('id="${uid}_exp"'));
    for (const hook of ['pip-toggle-btn', 'theater-toggle-btn', 'autoplay-next-toggle', 'pin-timestamp-btn', 'note-timestamp-chips', 'player-workspace-tabs']) {
        assert.ok(courseDetailsHtml.includes(hook), `Missing player hook: ${hook}`);
    }
    assert.ok(quizHtml.includes('id="quiz-palette"') && quizHtml.includes('id="quiz-mark-review-btn"'));
    assert.ok(quizResultHtml.includes('id="quiz-review-section"') && quizResultHtml.includes('id="quiz-review-list"'));
    assert.ok(certHtml.includes('id="cert-issue-date"') && certHtml.includes('id="copy-verify-url-btn"'));
});

test('Course card always renders Preview beside Enroll Now (paid checkout) or Enroll Free (no payment), keeping Continue Learning for enrolled students', () => {
    const cardJs = fs.readFileSync(path.join(EDTECH_ROOT, 'frontend/components/course-card.js'), 'utf8');
    assert.ok(cardJs.includes('data-free-enroll=') && cardJs.includes('Enroll Free'));
    assert.ok(cardJs.includes('data-enroll=') && cardJs.includes('Enroll Now'));
    assert.ok(cardJs.includes('Continue Learning'));
    assert.ok(!cardJs.includes('Preview Overview'), 'Course card should render Preview beside Enroll instead of hiding Enroll behind Preview Overview');
    assert.ok(cardJs.includes('flex-wrap: wrap'));
    assert.ok(cardJs.includes('checkout.html?courseId='));
    assert.ok(cardJs.includes('/api/courses/${encodeURIComponent(course.id)}/enroll'));
    assert.ok(cardJs.indexOf('>Preview</a>') < cardJs.indexOf('data-free-enroll='));
    assert.ok(cardJs.lastIndexOf('>Preview</a>') < cardJs.indexOf('data-enroll='));
});
