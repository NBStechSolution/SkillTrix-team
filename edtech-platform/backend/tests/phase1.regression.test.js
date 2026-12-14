const test = require('node:test');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

process.env.NODE_ENV = 'test';
process.env.ALLOW_DEMO_PAYMENTS = 'true';
delete process.env.RAZORPAY_KEY_ID;
delete process.env.RAZORPAY_KEY_SECRET;

const { setTestAdapters, resetAdapters } = require('../config/firebase');
const { createMockFirestore, createMockAuth } = require('./mockStore');
const { buildCorsConfig, DEFAULT_DEV_ORIGINS } = require('../config/cors');
const { ensureStarterCatalog, resetSeedState, STARTER_COURSES, STARTER_QUIZZES } = require('../config/seedData');
const paymentService = require('../services/paymentService');
const { createServerApp } = require('../server');

function createFakeVideoElement({ initialReadyState = 0, duration = 120 } = {}) {
    const listeners = new Map();
    return {
        src: '',
        currentTime: 0,
        readyState: initialReadyState,
        duration,
        loadCalls: 0,
        pauseCalls: 0,
        attributesRemoved: [],
        addEventListener(type, fn) {
            if (!listeners.has(type)) listeners.set(type, new Set());
            listeners.get(type).add(fn);
        },
        removeEventListener(type, fn) {
            listeners.get(type)?.delete(fn);
        },
        dispatch(type) {
            for (const fn of Array.from(listeners.get(type) || [])) {
                fn({ type });
            }
        },
        load() {
            this.loadCalls += 1;
        },
        pause() {
            this.pauseCalls += 1;
        },
        removeAttribute(attr) {
            this.attributesRemoved.push(attr);
            if (attr === 'src') this.src = '';
        },
        listenerCount(type) {
            return listeners.get(type)?.size || 0;
        },
    };
}

test('CORS configuration supports dev defaults, explicit production origins, rejects wildcard/missing prod origins, and blocks unlisted HTTP origins', async () => {
    const devCfg = buildCorsConfig({ NODE_ENV: 'development' });
    for (const expected of DEFAULT_DEV_ORIGINS) {
        assert.ok(devCfg.allowedOrigins.includes(expected));
    }

    assert.throws(
        () => buildCorsConfig({ NODE_ENV: 'production' }),
        /CORS_ORIGINS or FRONTEND_URL must be configured in production/i
    );
    assert.throws(
        () => buildCorsConfig({ NODE_ENV: 'development', CORS_ORIGINS: '*' }),
        /wildcard "\*"/i
    );
    assert.throws(
        () => buildCorsConfig({ NODE_ENV: 'development', CORS_ORIGINS: 'not-a-valid-origin' }),
        /invalid origin/i
    );

    const prodCfg = buildCorsConfig({
        NODE_ENV: 'production',
        CORS_ORIGINS: 'https://skilltrix.example.com/, https://admin.skilltrix.example.com',
    });
    assert.deepEqual(prodCfg.allowedOrigins, [
        'https://skilltrix.example.com',
        'https://admin.skilltrix.example.com',
    ]);

    const mockDb = createMockFirestore();
    const mockAuth = createMockAuth();
    setTestAdapters({ db: mockDb, auth: mockAuth });

    const { server } = createServerApp({
        NODE_ENV: 'development',
        CORS_ORIGINS: 'http://allowed.skilltrix.local:3000',
    });
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
        // Server-to-server request without Origin succeeds
        const noOriginRes = await fetch(`${baseUrl}/api/health`);
        assert.equal(noOriginRes.status, 200);

        // Allowed Origin receives CORS header
        const allowedRes = await fetch(`${baseUrl}/api/health`, {
            headers: { Origin: 'http://allowed.skilltrix.local:3000' },
        });
        assert.equal(allowedRes.status, 200);
        assert.equal(
            allowedRes.headers.get('access-control-allow-origin'),
            'http://allowed.skilltrix.local:3000'
        );

        // Allowed preflight returns 204
        const allowedPreflight = await fetch(`${baseUrl}/api/health`, {
            method: 'OPTIONS',
            headers: {
                Origin: 'http://allowed.skilltrix.local:3000',
                'Access-Control-Request-Method': 'GET',
            },
        });
        assert.equal(allowedPreflight.status, 204);

        // Disallowed Origin is blocked with 403
        const blockedRes = await fetch(`${baseUrl}/api/health`, {
            headers: { Origin: 'https://evil.example.net' },
        });
        assert.equal(blockedRes.status, 403);
        const blockedJson = await blockedRes.json();
        assert.equal(blockedJson.error, 'Forbidden');
        assert.match(blockedJson.message, /CORS/i);
    } finally {
        server.close();
        resetAdapters();
    }
});

test('Course visibility hides drafts from guests and students while allowing authenticated admin draft management', async () => {
    resetSeedState();
    const mockDb = createMockFirestore();
    const mockAuth = createMockAuth({
        'admin-token': { uid: 'uid_admin', email: 'admin@skilltrix.dev', role: 'admin' },
        'student-token': { uid: 'uid_student', email: 'stu@skilltrix.dev' },
    });

    await mockDb.collection('students').doc('uid_admin').set({ uid: 'uid_admin', role: 'admin' });
    await mockDb.collection('students').doc('uid_student').set({ uid: 'uid_student', role: 'student' });

    await mockDb.collection('courses').doc('pub_course').set({
        title: 'Published Node Masterclass',
        description: 'Live API course',
        category: 'Web Dev',
        price: 999,
        instructor: 'Mentor A',
        status: 'Published',
        modules: [],
    });
    await mockDb.collection('courses').doc('draft_course').set({
        title: 'Unreleased Draft Bootcamp',
        description: 'Still in authoring',
        category: 'Web Dev',
        price: 1999,
        instructor: 'Mentor B',
        status: 'Draft',
        modules: [],
    });
    await mockDb.collection('settings').doc('catalogSeeded').set({ status: 'completed' });

    setTestAdapters({ db: mockDb, auth: mockAuth });
    const { server } = createServerApp();
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;

    try {
        // Public list shows only Published courses
        const guestList = await fetch(`${baseUrl}/api/courses`);
        assert.equal(guestList.status, 200);
        const guestListJson = await guestList.json();
        assert.deepEqual(guestListJson.data.map((c) => c.id), ['pub_course']);

        // Category/search filter still works on Published catalog
        const filteredList = await fetch(`${baseUrl}/api/courses?category=Web%20Dev&search=Masterclass`);
        assert.equal(filteredList.status, 200);
        const filteredJson = await filteredList.json();
        assert.equal(filteredJson.data.length, 1);
        assert.equal(filteredJson.data[0].id, 'pub_course');

        // Guests and students cannot pass includeDrafts=true
        const guestDraftReq = await fetch(`${baseUrl}/api/courses?includeDrafts=true`);
        assert.equal(guestDraftReq.status, 401);

        const studentDraftReq = await fetch(`${baseUrl}/api/courses?includeDrafts=true`, {
            headers: { Authorization: 'Bearer student-token' },
        });
        assert.equal(studentDraftReq.status, 403);

        // Admins can fetch both Draft and Published courses
        const adminDraftReq = await fetch(`${baseUrl}/api/courses?includeDrafts=true`, {
            headers: { Authorization: 'Bearer admin-token' },
        });
        assert.equal(adminDraftReq.status, 200);
        const adminDraftJson = await adminDraftReq.json();
        assert.equal(adminDraftJson.data.length, 2);
        assert.ok(adminDraftJson.data.some((c) => c.id === 'draft_course' && c.status === 'Draft'));

        // Detail endpoint hides drafts (404) from guests and students, exposes (200) to admin
        const guestDetail = await fetch(`${baseUrl}/api/courses/draft_course`);
        assert.equal(guestDetail.status, 404);

        const studentDetail = await fetch(`${baseUrl}/api/courses/draft_course`, {
            headers: { Authorization: 'Bearer student-token' },
        });
        assert.equal(studentDetail.status, 404);

        const adminDetail = await fetch(`${baseUrl}/api/courses/draft_course`, {
            headers: { Authorization: 'Bearer admin-token' },
        });
        assert.equal(adminDetail.status, 200);
        const adminDetailJson = await adminDetail.json();
        assert.equal(adminDetailJson.data.title, 'Unreleased Draft Bootcamp');
    } finally {
        server.close();
        resetAdapters();
        resetSeedState();
    }
});

test('ensureStarterCatalog retries after transient failure, handles concurrent calls safely, recovers partial seeds, and preserves manual catalogs', async () => {
    resetSeedState();
    setTestAdapters({ db: null, auth: null });

    try {
        // 1. Uninitialized DB skips cleanly without locking out subsequent retries
        const skipped = await ensureStarterCatalog();
        assert.equal(skipped.seeded, false);
        assert.equal(skipped.reason, 'db_uninitialized');

        // 2. Attach DB and verify retry succeeds
        const mockDb = createMockFirestore();
        // Pre-seed a partial starter state with customized doc and check it isn't overwritten
        await mockDb.collection('courses').doc(STARTER_COURSES[0].id).set({
            ...STARTER_COURSES[0],
            title: 'Custom Preserved Starter Course Title',
        });
        setTestAdapters({ db: mockDb, auth: null });

        // Concurrent callers coalesce onto a single in-flight promise and do not create duplicates
        const results = await Promise.all([
            ensureStarterCatalog(),
            ensureStarterCatalog(),
            ensureStarterCatalog(),
        ]);
        assert.equal(results[0], results[1]);
        assert.equal(results[1], results[2]);
        assert.equal(results[0].seeded, true);
        assert.equal(results[0].createdCourses, STARTER_COURSES.length - 1);
        assert.equal(results[0].createdQuizzes, Object.keys(STARTER_QUIZZES).length);

        const seededCoursesSnap = await mockDb.collection('courses').get();
        const seededQuizzesSnap = await mockDb.collection('quizzes').get();
        assert.equal(seededCoursesSnap.size, STARTER_COURSES.length);
        assert.equal(seededQuizzesSnap.size, Object.keys(STARTER_QUIZZES).length);

        const preserved = await mockDb.collection('courses').doc(STARTER_COURSES[0].id).get();
        assert.equal(preserved.data().title, 'Custom Preserved Starter Course Title');

        const metaSnap = await mockDb.collection('settings').doc('catalogSeeded').get();
        assert.equal(metaSnap.data().status, 'completed');

        // Subsequent call uses completed state / memory cache
        const cached = await ensureStarterCatalog();
        assert.equal(cached.seeded, false);

        // 3. Preserve manually created non-starter catalog without injecting starter courses
        resetSeedState();
        const manualDb = createMockFirestore();
        await manualDb.collection('courses').doc('custom_only_1').set({
            title: 'Custom Cohort Course',
            status: 'Published',
        });
        setTestAdapters({ db: manualDb, auth: null });

        const manualResult = await ensureStarterCatalog();
        assert.equal(manualResult.seeded, false);
        assert.equal(manualResult.alreadyInitialized, true);

        const allCourses = await manualDb.collection('courses').get();
        assert.deepEqual(allCourses.docs.map((d) => d.id), ['custom_only_1']);
        const manualMeta = await manualDb.collection('settings').doc('catalogSeeded').get();
        assert.equal(manualMeta.data().skippedManualCatalog, true);
    } finally {
        resetAdapters();
        resetSeedState();
    }
});

test('Payment mode separation blocks demo/unconfigured orders in production and blocks duplicate payment verification & double enrollment', async () => {
    const prevEnv = {
        NODE_ENV: process.env.NODE_ENV,
        ALLOW_DEMO_PAYMENTS: process.env.ALLOW_DEMO_PAYMENTS,
        RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID,
        RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET,
    };

    try {
        // Production disables demo payments even if ALLOW_DEMO_PAYMENTS=true
        process.env.NODE_ENV = 'production';
        process.env.ALLOW_DEMO_PAYMENTS = 'true';
        delete process.env.RAZORPAY_KEY_ID;
        delete process.env.RAZORPAY_KEY_SECRET;

        assert.equal(paymentService.isDemoPaymentAllowed(), false);
        assert.equal(paymentService.getPaymentMode(), 'unconfigured');
        await assert.rejects(() => paymentService.createOrder(1999, 'rcpt_test'), { status: 503 });

        // Test/Live key classification
        process.env.RAZORPAY_KEY_ID = 'rzp_test_mock_only';
        process.env.RAZORPAY_KEY_SECRET = 'mock_secret_only';
        assert.equal(paymentService.getPaymentMode(), 'razorpay_test');

        process.env.RAZORPAY_KEY_ID = 'rzp_live_mock_only';
        assert.equal(paymentService.getPaymentMode(), 'razorpay_live');

        // Check /api/payments/config and /api/payments/create-order in unconfigured mode -> 503
        process.env.NODE_ENV = 'production';
        process.env.ALLOW_DEMO_PAYMENTS = 'true';
        delete process.env.RAZORPAY_KEY_ID;
        delete process.env.RAZORPAY_KEY_SECRET;

        resetSeedState();
        const mockDb = createMockFirestore();
        const mockAuth = createMockAuth({
            'student-token': { uid: 'uid_stu', email: 'stu@skilltrix.dev', name: 'Riya Sen' },
        });
        await mockDb.collection('students').doc('uid_stu').set({
            uid: 'uid_stu',
            email: 'stu@skilltrix.dev',
            displayName: 'Riya Sen',
            enrolledCourses: [],
        });
        await mockDb.collection('courses').doc('course_1').set({
            title: 'Full-Stack React & Node Bootcamp',
            description: 'Master React, Node, Express, and production deployment.',
            category: 'Web Dev',
            instructor: 'Dr. Sarah Jenkins',
            price: 1999,
            status: 'Published',
            enrolled: 0,
            modules: [
                {
                    id: 'mod_1',
                    title: 'Module 1: Core Architecture',
                    lessons: [
                        { id: 'c1_l1', title: '1.1 Foundations', duration: '12:00', videoUrl: 'https://cdn.example.com/c1_l1.mp4' },
                    ],
                },
            ],
        });
        await mockDb.collection('settings').doc('catalogSeeded').set({ status: 'completed' });

        setTestAdapters({ db: mockDb, auth: mockAuth });
        const { server } = createServerApp({
            NODE_ENV: 'production',
            CORS_ORIGINS: 'https://skilltrix.example.com',
        });
        await new Promise((resolve) => server.listen(0, resolve));
        const { port } = server.address();
        const baseUrl = `http://127.0.0.1:${port}`;

        try {
            const unconfConfig = await fetch(`${baseUrl}/api/payments/config`);
            assert.equal(unconfConfig.status, 200);
            const unconfConfigJson = await unconfConfig.json();
            assert.equal(unconfConfigJson.data.available, false);
            assert.equal(unconfConfigJson.data.mode, 'unconfigured');
            assert.equal(unconfConfigJson.data.demoMode, false);

            const unconfOrder = await fetch(`${baseUrl}/api/payments/create-order`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
                body: JSON.stringify({ courseId: 'course_1' }),
            });
            assert.equal(unconfOrder.status, 503);

            // Enable test/demo mode and verify duplicate payment protection & enrollment preservation
            process.env.NODE_ENV = 'test';
            process.env.ALLOW_DEMO_PAYMENTS = 'true';

            const demoOrderRes = await fetch(`${baseUrl}/api/payments/create-order`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
                body: JSON.stringify({ courseId: 'course_1' }),
            });
            assert.equal(demoOrderRes.status, 200);
            const demoOrderJson = await demoOrderRes.json();

            const verifyPayload = {
                razorpay_order_id: demoOrderJson.data.id,
                razorpay_payment_id: demoOrderJson.data.demoPaymentId,
                razorpay_signature: demoOrderJson.data.demoSignature,
            };

            const firstVerify = await fetch(`${baseUrl}/api/payments/verify`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
                body: JSON.stringify(verifyPayload),
            });
            assert.equal(firstVerify.status, 200);

            // Second verify attempt returns 409 Conflict and does NOT duplicate payment records
            const duplicateVerify = await fetch(`${baseUrl}/api/payments/verify`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
                body: JSON.stringify(verifyPayload),
            });
            assert.equal(duplicateVerify.status, 409);
            const dupJson = await duplicateVerify.json();
            assert.equal(dupJson.alreadyProcessed, true);

            const paymentsSnap = await mockDb.collection('payments').get();
            assert.equal(paymentsSnap.size, 1);

            const studentSnap = await mockDb.collection('students').doc('uid_stu').get();
            assert.deepEqual(studentSnap.data().enrolledCourses, ['course_1']);

            // Trying to purchase an already-enrolled course is rejected with 400
            const rebuyRes = await fetch(`${baseUrl}/api/payments/create-order`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
                body: JSON.stringify({ courseId: 'course_1' }),
            });
            assert.equal(rebuyRes.status, 400);
        } finally {
            server.close();
            resetAdapters();
            resetSeedState();
        }
    } finally {
        process.env.NODE_ENV = prevEnv.NODE_ENV;
        process.env.ALLOW_DEMO_PAYMENTS = prevEnv.ALLOW_DEMO_PAYMENTS;
        if (prevEnv.RAZORPAY_KEY_ID) process.env.RAZORPAY_KEY_ID = prevEnv.RAZORPAY_KEY_ID;
        else delete process.env.RAZORPAY_KEY_ID;
        if (prevEnv.RAZORPAY_KEY_SECRET) process.env.RAZORPAY_KEY_SECRET = prevEnv.RAZORPAY_KEY_SECRET;
        else delete process.env.RAZORPAY_KEY_SECRET;
    }
});

test('Frontend player-helpers restore valid timestamps after metadata loads, guard rapid switching, and throttle progress updates', async () => {
    const helperUrl = pathToFileURL(
        path.resolve(__dirname, '../../frontend/pages/courses/player-helpers.js')
    ).href;
    const {
        validateResumeTimestamp,
        shouldSaveProgress,
        createLessonPlayerController,
    } = await import(helperUrl);

    assert.equal(validateResumeTimestamp(-5, 100), 0);
    assert.equal(validateResumeTimestamp('invalid', 100), 0);
    assert.equal(validateResumeTimestamp(42.8, 100), 42);
    assert.equal(validateResumeTimestamp(100, 100), 0);
    assert.equal(validateResumeTimestamp(150, 100), 0);
    assert.equal(validateResumeTimestamp(99.9, 100), 99);

    assert.equal(shouldSaveProgress(null, { lastLessonId: 'l1', timestamp: 0 }), false);
    assert.equal(shouldSaveProgress(null, { lastLessonId: 'l1', timestamp: 6 }), true);
    assert.equal(shouldSaveProgress({ lastLessonId: 'l1', timestamp: 10 }, { lastLessonId: 'l1', timestamp: 12 }), false);
    assert.equal(shouldSaveProgress({ lastLessonId: 'l1', timestamp: 10 }, { lastLessonId: 'l1', timestamp: 12 }, { force: true }), true);
    assert.equal(shouldSaveProgress({ lastLessonId: 'l1', timestamp: 10 }, { lastLessonId: 'l1', timestamp: 15 }), true);

    const videoEl = createFakeVideoElement({ initialReadyState: 0, duration: 180 });
    const unavailableCalls = [];
    const readyCalls = [];

    const controller = createLessonPlayerController({
        videoEl,
        onUnavailable: (lesson, msg) => unavailableCalls.push({ lessonId: lesson?.id, msg }),
        onReady: (lesson, time) => readyCalls.push({ lessonId: lesson?.id, time }),
    });

    // Missing video URL triggers unavailable state
    controller.loadLesson({ id: 'l_missing', videoUrl: '' }, 20);
    assert.equal(unavailableCalls.length, 1);

    // Waiting for loadedmetadata before seeking, plus rapid switch ignores old lesson error
    controller.loadLesson({ id: 'l1', videoUrl: 'https://cdn.example.com/1.mp4' }, 45);
    assert.equal(videoEl.currentTime, 0);

    // Switch immediately to lesson 2 before lesson 1 metadata arrives
    controller.loadLesson({ id: 'l2', videoUrl: 'https://cdn.example.com/2.mp4' }, 65);
    videoEl.dispatch('loadedmetadata');
    assert.equal(videoEl.currentTime, 65);
    assert.equal(readyCalls.length, 1);
    assert.equal(readyCalls[0].lessonId, 'l2');

    // Out-of-bounds timestamp beyond duration resets to 0
    const videoEl2 = createFakeVideoElement({ initialReadyState: 1, duration: 90 });
    let readyBeyond = null;
    const ctrl2 = createLessonPlayerController({
        videoEl: videoEl2,
        onReady: (_, t) => { readyBeyond = t; },
    });
    ctrl2.loadLesson({ id: 'l3', videoUrl: 'https://cdn.example.com/3.mp4' }, 300);
    assert.equal(videoEl2.currentTime, 0);
    assert.equal(readyBeyond, 0);

    controller.destroy();
    ctrl2.destroy();
    assert.equal(videoEl.listenerCount('loadedmetadata'), 0);
});

test('Frontend auth-errors helper identifies recent-login re-authentication errors and formats safe messages', async () => {
    const authErrorsUrl = pathToFileURL(
        path.resolve(__dirname, '../../frontend/scripts/auth-errors.js')
    ).href;
    const { requiresReauthentication, formatAuthError } = await import(authErrorsUrl);

    assert.equal(requiresReauthentication({ code: 'auth/requires-recent-login' }), true);
    assert.equal(requiresReauthentication({ code: 'auth/wrong-password' }), false);
    assert.equal(requiresReauthentication(null), false);

    assert.match(formatAuthError({ code: 'auth/requires-recent-login' }), /verify your current session/i);
    assert.equal(
        formatAuthError({ message: 'Firebase: Password should be stronger (auth/unknown-custom).' }),
        'Password should be stronger'
    );
    assert.equal(formatAuthError(null, 'Custom fallback'), 'Custom fallback');
});
