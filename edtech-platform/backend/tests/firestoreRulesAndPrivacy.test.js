const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

process.env.NODE_ENV = 'test';

const { setTestAdapters, resetAdapters } = require('../config/firebase');
const { resetSeedState } = require('../config/seedData');
const { createMockFirestore, createMockAuth } = require('./mockStore');
const { createServerApp } = require('../server');
const resultModel = require('../../database/quizzes/resultModel');
const { isAuthorizedForRoom } = require('../services/socketHandler');

const RULES_PATH = path.resolve(__dirname, '../../firestore.rules');

test('Courses API enforces explicit Published status, public allowlist fields, and enrollment-gated media URLs', async () => {
    resetSeedState();
    const prevSkipSeed = process.env.SKIP_STARTER_SEED;
    process.env.SKIP_STARTER_SEED = 'true';

    const mockDb = createMockFirestore();
    const mockAuth = createMockAuth({
        'stu-tok': { uid: 'u_stu', email: 'stu@skilltrix.dev' },
        'enr-tok': { uid: 'u_enr', email: 'enr@skilltrix.dev' },
        'adm-tok': { uid: 'u_adm', email: 'adm@skilltrix.dev' },
    });

    await mockDb.collection('students').doc('u_stu').set({
        uid: 'u_stu',
        role: 'student',
        enrolledCourses: [],
    });
    await mockDb.collection('students').doc('u_enr').set({
        uid: 'u_enr',
        role: 'student',
        enrolledCourses: ['c_paid', 'c_missing_status'],
    });
    await mockDb.collection('students').doc('u_adm').set({
        uid: 'u_adm',
        role: 'admin',
        enrolledCourses: [],
    });

    await mockDb.collection('courses').doc('c_paid').set({
        title: 'Paid Production Course',
        description: 'Secure full-stack curriculum',
        category: 'Web Dev',
        instructor: 'SkillTrix Lead',
        theme: 'bg-indigo',
        status: 'Published',
        price: '1499',
        rating: '4.9',
        reviewsCnt: '12',
        enrolled: 55,
        thumbnailUrl: 'https://cdn.example.com/thumb.png',
        googleMeetLink: 'https://meet.google.com/secret-live-room',
        syllabusLink: 'https://cdn.example.com/private-syllabus.pdf',
        internalSecretNote: 'DO_NOT_LEAK',
        modules: [
            {
                id: 'm1',
                title: 'Module 1',
                lessons: [
                    {
                        id: 'l1',
                        title: 'Lesson 1',
                        duration: '12:00',
                        summary: 'Overview',
                        videoUrl: 'https://cdn.example.com/paid-video-1.mp4',
                        materialUrl: 'https://cdn.example.com/paid-notes.pdf',
                    },
                ],
            },
        ],
    });

    await mockDb.collection('courses').doc('c_missing_status').set({
        title: 'Legacy Course Without Status',
        description: 'Must not be treated as published',
        category: 'Web Dev',
        instructor: 'Mentor',
        price: 0,
        modules: [
            {
                id: 'm1',
                title: 'M1',
                lessons: [{ id: 'l1', title: 'Hidden', videoUrl: 'https://cdn.example.com/hidden.mp4' }],
            },
        ],
    });

    await mockDb.collection('courses').doc('c_draft').set({
        title: 'Draft Course',
        description: 'Hidden from students',
        category: 'Web Dev',
        instructor: 'Mentor',
        status: 'Draft',
        price: 499,
        modules: [],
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
        // 1. Public list returns ONLY published course using explicitly approved fields
        const guestListRes = await fetch(`${baseUrl}/api/courses`);
        assert.equal(guestListRes.status, 200);
        const guestList = (await guestListRes.json()).data;
        assert.equal(guestList.length, 1);
        assert.equal(guestList[0].id, 'c_paid');
        assert.equal(guestList[0].googleMeetLink, undefined);
        assert.equal(guestList[0].syllabusLink, undefined);
        assert.equal(guestList[0].internalSecretNote, undefined);
        assert.equal(guestList[0].modules[0].lessons[0].title, 'Lesson 1');
        assert.equal(guestList[0].modules[0].lessons[0].videoUrl, undefined);
        assert.equal(guestList[0].modules[0].lessons[0].materialUrl, undefined);

        // 2. Missing-status course is hidden from guests and students on detail & enroll
        const missingGuest = await fetch(`${baseUrl}/api/courses/c_missing_status`);
        assert.equal(missingGuest.status, 404);
        const missingStu = await fetch(`${baseUrl}/api/courses/c_missing_status`, {
            headers: { Authorization: 'Bearer stu-tok' },
        });
        assert.equal(missingStu.status, 404);
        const enrollMissing = await fetch(`${baseUrl}/api/courses/c_missing_status/enroll`, {
            method: 'POST',
            headers: { Authorization: 'Bearer stu-tok' },
        });
        assert.equal(enrollMissing.status, 404);

        // 3. Un-enrolled student gets sanitized metadata ONLY on c_paid (no videoUrl or Meet link)
        const stuDetail = await fetch(`${baseUrl}/api/courses/c_paid`, {
            headers: { Authorization: 'Bearer stu-tok' },
        });
        assert.equal(stuDetail.status, 200);
        const stuCourse = (await stuDetail.json()).data;
        assert.equal(stuCourse.modules[0].lessons[0].videoUrl, undefined);
        assert.equal(stuCourse.googleMeetLink, undefined);
        assert.equal(stuCourse.syllabusLink, undefined);

        // 4. Enrolled student gets protected videoUrl & course resource links
        const enrDetail = await fetch(`${baseUrl}/api/courses/c_paid`, {
            headers: { Authorization: 'Bearer enr-tok' },
        });
        assert.equal(enrDetail.status, 200);
        const enrCourse = (await enrDetail.json()).data;
        assert.equal(enrCourse.modules[0].lessons[0].videoUrl, 'https://cdn.example.com/paid-video-1.mp4');
        assert.equal(enrCourse.googleMeetLink, 'https://meet.google.com/secret-live-room');
        assert.equal(enrCourse.syllabusLink, 'https://cdn.example.com/private-syllabus.pdf');

        // 5. Admin without Firebase custom claims still inspects unpublished/missing-status courses
        const admMissing = await fetch(`${baseUrl}/api/courses/c_missing_status`, {
            headers: { Authorization: 'Bearer adm-tok' },
        });
        assert.equal(admMissing.status, 200);
        const admCourse = (await admMissing.json()).data;
        assert.equal(admCourse.status, 'Unpublished');

        // 6. Socket room membership rejects unpublished course even when in enrolledCourses
        assert.equal(await isAuthorizedForRoom({ uid: 'u_enr', role: 'student', enrolledCourses: ['c_paid', 'c_missing_status'] }, 'general'), true);
        assert.equal(await isAuthorizedForRoom({ uid: 'u_enr', role: 'student', enrolledCourses: ['c_paid', 'c_missing_status'] }, 'c_paid'), true);
        assert.equal(await isAuthorizedForRoom({ uid: 'u_enr', role: 'student', enrolledCourses: ['c_paid', 'c_missing_status'] }, 'c_missing_status'), false);
        assert.equal(await isAuthorizedForRoom({ uid: 'u_stu', role: 'student', enrolledCourses: [] }, 'c_paid'), false);
    } finally {
        if (prevSkipSeed === undefined) delete process.env.SKIP_STARTER_SEED;
        else process.env.SKIP_STARTER_SEED = prevSkipSeed;
        server.close();
        resetAdapters();
        resetSeedState();
    }
});

test('Reviews and leaderboard strip private PII and honor students precedence over stale legacy users roles', async () => {
    resetSeedState();
    const prevSkipSeed = process.env.SKIP_STARTER_SEED;
    process.env.SKIP_STARTER_SEED = 'true';

    const mockDb = createMockFirestore();
    const mockAuth = createMockAuth({
        'demoted-tok': { uid: 'u_demoted', email: 'demoted@skilltrix.dev' },
        'legacy-adm-tok': { uid: 'u_legacy_adm', email: 'legadm@skilltrix.dev' },
    });

    // Stale legacy admin downgraded to student in canonical students/{uid}
    await mockDb.collection('users').doc('u_demoted').set({ uid: 'u_demoted', role: 'admin', name: 'Old Admin' });
    await mockDb.collection('students').doc('u_demoted').set({ uid: 'u_demoted', role: 'student', displayName: 'Demoted User' });

    // Valid legacy admin with no students/{uid} doc and no custom claims
    await mockDb.collection('users').doc('u_legacy_adm').set({ uid: 'u_legacy_adm', role: 'admin', name: 'Legacy Admin' });

    await mockDb.collection('courses').doc('c_pub').set({
        title: 'Public Course',
        description: 'Desc',
        category: 'Web Dev',
        instructor: 'Instructor',
        status: 'Published',
        price: 500,
    });
    await mockDb.collection('reviews').doc('rev_1').set({
        uid: 'u_secret_reviewer',
        email: 'secret@skilltrix.dev',
        studentName: 'Asha',
        courseId: 'c_pub',
        courseTitle: 'Public Course',
        rating: 5,
        comment: 'Clear syllabus!',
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
        // 1. Reviews public endpoints exclude uid and email
        const revRes = await fetch(`${baseUrl}/api/reviews/course/c_pub`);
        assert.equal(revRes.status, 200);
        const revList = (await revRes.json()).data;
        assert.equal(revList.length, 1);
        assert.equal(revList[0].studentName, 'Asha');
        assert.equal(revList[0].uid, undefined);
        assert.equal(revList[0].email, undefined);

        const courseRes = await fetch(`${baseUrl}/api/courses/c_pub`);
        const courseData = (await courseRes.json()).data;
        assert.equal(courseData.reviews[0].uid, undefined);
        assert.equal(courseData.reviews[0].email, undefined);

        // 2. Leaderboard strips email/phone/arbitrary private keys on write & read
        await resultModel.updateLeaderboardEntry('u_demoted', {
            name: 'Demoted User',
            score: 180,
            averageScore: 90,
            rank: 'Master',
            coursesCompleted: 2,
            email: 'leak@skilltrix.dev',
            phone: '+91 9000000000',
        });
        const lbRes = await fetch(`${baseUrl}/api/leaderboard`);
        assert.equal(lbRes.status, 200);
        const lbData = (await lbRes.json()).data;
        assert.equal(lbData.length, 1);
        assert.equal(lbData[0].name, 'Demoted User');
        assert.equal(lbData[0].email, undefined);
        assert.equal(lbData[0].phone, undefined);

        // 3. Demoted student cannot access admin routes even with stale users role
        const demotedAdminRes = await fetch(`${baseUrl}/api/admin/stats`, {
            headers: { Authorization: 'Bearer demoted-tok' },
        });
        assert.equal(demotedAdminRes.status, 403);

        // 4. Legacy admin in users/{uid} (without custom claims or students/{uid}) retains admin access
        const legacyAdminRes = await fetch(`${baseUrl}/api/admin/stats`, {
            headers: { Authorization: 'Bearer legacy-adm-tok' },
        });
        assert.equal(legacyAdminRes.status, 200);
    } finally {
        if (prevSkipSeed === undefined) delete process.env.SKIP_STARTER_SEED;
        else process.env.SKIP_STARTER_SEED = prevSkipSeed;
        server.close();
        resetAdapters();
        resetSeedState();
    }
});

test('firestore.rules enforces least privilege, missing-status fail-closed, claim guards, and private collection lockdown', () => {
    const rules = fs.readFileSync(RULES_PATH, 'utf8');

    assert.match(rules, /rules_version\s*=\s*'2';/);
    assert.match(rules, /'role'\s+in\s+request\.auth\.token/);
    assert.match(rules, /'admin'\s+in\s+request\.auth\.token/);
    assert.match(rules, /!hasStudentDoc\(\)/);
    assert.match(rules, /'status'\s+in\s+data\s*&&\s*data\.status\s+is\s+string/);
    assert.equal(rules.includes("!('status' in resource.data)"), false);
    assert.match(rules, /match \/courses\/\{courseId\}[\s\S]*?isPublishedCourseData\(resource\.data\)\s*&&\s*isEnrolledInCourse\(courseId\)/);
    assert.match(rules, /match \/live_chat\/\{messageId\}[\s\S]*?canAccessChatRoom\(resource\.data\.roomId\)/);
    assert.match(rules, /match \/reviews\/\{reviewId\}[\s\S]*?allow read, write: if false;/);

    const lockedCollections = [
        'students',
        'users',
        'student_progress',
        'student_notes',
        'quizzes',
        'quizResults',
        'paymentOrders',
        'payments',
        'paymentWebhookEvents',
        'certificates',
        'directMessages',
        'assignments',
        'assignmentSubmissions',
        'contacts',
        'newsletter',
        'settings',
        'counters',
    ];
    for (const col of lockedCollections) {
        assert.match(rules, new RegExp(`match /${col}/\\{docId\\} \\{ allow read, write: if false; \\}`));
    }
    assert.match(rules, /match \/\{document=\*\*\}[\s\S]*?allow read, write: if false;/);
});
