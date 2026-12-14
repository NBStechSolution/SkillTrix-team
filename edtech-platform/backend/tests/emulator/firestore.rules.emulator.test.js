const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
    initializeTestEnvironment,
    assertFails,
    assertSucceeds,
} = require('@firebase/rules-unit-testing');
const {
    doc,
    getDoc,
    setDoc,
    updateDoc,
    deleteDoc,
    addDoc,
    collection,
    query,
    where,
    orderBy,
    limit,
    getDocs,
    onSnapshot,
} = require('firebase/firestore');

const EMULATOR_PROJECT_ID = 'demo-skilltrix';
const EMULATOR_HOST = '127.0.0.1';
const FIRESTORE_PORT = 8080;
const HUB_PORT = 4400;
const RULES_PATH = path.resolve(__dirname, '../../../firestore.rules');

let testEnv;

async function verifyRunningEmulator() {
    const res = await fetch(`http://${EMULATOR_HOST}:${HUB_PORT}/emulators`);
    assert.equal(res.status, 200, 'Firebase Emulator Hub must be reachable on 127.0.0.1:4400');
    const json = await res.json();
    assert.equal(json.firestore?.port, FIRESTORE_PORT, 'Firestore Emulator must be listening on port 8080');
}

async function seedIsolatedFixtureData() {
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
        const db = ctx.firestore();

        // Courses (Published uppercase, Published lowercase, Draft, and missing status)
        await setDoc(doc(db, 'courses', 'course_pub_paid'), {
            title: 'Full Stack System Design',
            description: 'Paid published course',
            category: 'Web Dev',
            instructor: 'SkillTrix Lead',
            status: 'Published',
            price: 1499,
            modules: [
                {
                    id: 'm1',
                    title: 'Module 1',
                    lessons: [{ id: 'l1', title: 'Architecture', videoUrl: 'https://cdn.example.com/paid-video.mp4' }],
                },
            ],
            googleMeetLink: 'https://meet.google.com/paid-live-room',
        });

        await setDoc(doc(db, 'courses', 'course_pub_free'), {
            title: 'Git Launchpad',
            description: 'Free published course',
            category: 'Web Dev',
            instructor: 'Mentor',
            status: 'published',
            price: 0,
            modules: [{ id: 'm1', title: 'Basics', lessons: [{ id: 'l1', title: 'Init', videoUrl: 'https://cdn.example.com/free.mp4' }] }],
        });

        await setDoc(doc(db, 'courses', 'course_draft'), {
            title: 'Unreleased Draft Course',
            description: 'Draft only',
            category: 'AI',
            instructor: 'Mentor',
            status: 'Draft',
            price: 999,
            modules: [{ id: 'm1', title: 'Secret', lessons: [{ id: 'l1', title: 'Draft', videoUrl: 'https://cdn.example.com/draft.mp4' }] }],
        });

        await setDoc(doc(db, 'courses', 'course_missing_status'), {
            title: 'Course Without Status Field',
            description: 'Should never be treated as published',
            category: 'Web Dev',
            instructor: 'Mentor',
            price: 0,
            modules: [{ id: 'm1', title: 'Hidden', lessons: [{ id: 'l1', title: 'Locked', videoUrl: 'https://cdn.example.com/hidden.mp4' }] }],
        });

        await setDoc(doc(db, 'courses', 'course_bad_types'), {
            title: 'Wrong Status Type',
            status: 12345,
            price: 'free',
        });

        // Students collection (canonical server-managed roles & enrollments)
        await setDoc(doc(db, 'students', 'stu_non_enrolled'), {
            uid: 'stu_non_enrolled',
            email: 'nonenrolled@example.com',
            displayName: 'Non Enrolled',
            role: 'student',
            enrolledCourses: ['course_other'],
        });

        await setDoc(doc(db, 'students', 'stu_enrolled'), {
            uid: 'stu_enrolled',
            email: 'enrolled@example.com',
            displayName: 'Enrolled Student',
            role: 'student',
            enrolledCourses: ['course_pub_paid', 'course_pub_free', 'course_draft', 'course_missing_status'],
        });

        await setDoc(doc(db, 'students', 'adm_db'), {
            uid: 'adm_db',
            email: 'admindb@example.com',
            displayName: 'DB Admin',
            role: 'admin',
            enrolledCourses: [],
        });

        await setDoc(doc(db, 'students', 'sup_db'), {
            uid: 'sup_db',
            email: 'superdb@example.com',
            displayName: 'DB Super Admin',
            role: 'superadmin',
            enrolledCourses: [],
        });

        await setDoc(doc(db, 'students', 'stu_minimal'), {
            uid: 'stu_minimal',
            displayName: 'Minimal Student Missing Role & EnrolledCourses',
        });

        await setDoc(doc(db, 'students', 'stu_bad_enrolled'), {
            uid: 'stu_bad_enrolled',
            role: 'student',
            enrolledCourses: 'course_pub_paid',
        });

        // Demoted user: students/{uid} is student while legacy users/{uid} still holds stale admin/enrollment
        await setDoc(doc(db, 'students', 'demoted_user'), {
            uid: 'demoted_user',
            email: 'demoted@example.com',
            displayName: 'Demoted User',
            role: 'student',
            enrolledCourses: [],
        });
        await setDoc(doc(db, 'users', 'demoted_user'), {
            uid: 'demoted_user',
            email: 'demoted@example.com',
            name: 'Demoted User',
            role: 'admin',
            enrolledCourses: ['course_pub_paid'],
        });

        // Legacy users collection without corresponding students doc
        await setDoc(doc(db, 'users', 'leg_stu'), {
            uid: 'leg_stu',
            email: 'legstu@example.com',
            name: 'Legacy Student',
            role: 'student',
            enrolledCourses: ['course_pub_paid'],
        });
        await setDoc(doc(db, 'users', 'leg_adm'), {
            uid: 'leg_adm',
            email: 'legadm@example.com',
            name: 'Legacy Admin',
            role: 'admin',
        });
        await setDoc(doc(db, 'users', 'leg_minimal'), {
            uid: 'leg_minimal',
            name: 'Legacy Minimal Missing Role & EnrolledCourses',
        });

        // Public-facing & listener collections
        await setDoc(doc(db, 'announcements', 'ann_1'), {
            title: 'Weekly AMA Session',
            message: 'Join at 7 PM IST',
            timestamp: 1700000001000,
        });

        await setDoc(doc(db, 'live_chat', 'msg_general'), {
            roomId: 'general',
            uid: 'adm_db',
            senderName: 'Instructor',
            text: 'Welcome to general live room!',
            timestamp: 1700000001000,
        });
        await setDoc(doc(db, 'live_chat', 'msg_course_pub'), {
            roomId: 'course_pub_paid',
            uid: 'adm_db',
            senderName: 'Instructor',
            text: 'Course classroom discussion',
            timestamp: 1700000002000,
        });
        await setDoc(doc(db, 'live_chat', 'msg_course_draft'), {
            roomId: 'course_draft',
            uid: 'adm_db',
            senderName: 'Instructor',
            text: 'Draft classroom message',
            timestamp: 1700000003000,
        });
        await setDoc(doc(db, 'live_chat', 'msg_course_missing'), {
            roomId: 'course_missing_status',
            uid: 'adm_db',
            senderName: 'Instructor',
            text: 'Missing status course room',
            timestamp: 1700000004000,
        });
        await setDoc(doc(db, 'live_chat', 'msg_missing_room'), {
            uid: 'adm_db',
            senderName: 'Malformed',
            text: 'Missing roomId field',
            timestamp: 1700000005000,
        });

        await setDoc(doc(db, 'leaderboard', 'stu_enrolled'), {
            uid: 'stu_enrolled',
            name: 'Enrolled Student',
            score: 250,
            averageScore: 92,
            rank: 'Master',
            coursesCompleted: 2,
        });

        await setDoc(doc(db, 'reviews', 'rev_1'), {
            uid: 'stu_enrolled',
            courseId: 'course_pub_paid',
            studentName: 'Enrolled Student',
            rating: 5,
            comment: 'Detailed modules',
        });

        // Private, financial, and server-owned collections
        await setDoc(doc(db, 'student_progress', 'stu_enrolled_course_pub_paid'), {
            uid: 'stu_enrolled',
            courseId: 'course_pub_paid',
            progressPercent: 50,
        });
        await setDoc(doc(db, 'student_notes', 'stu_enrolled_course_pub_paid'), {
            uid: 'stu_enrolled',
            courseId: 'course_pub_paid',
            content: 'Private notes',
        });
        await setDoc(doc(db, 'quizzes', 'course_pub_paid'), {
            courseId: 'course_pub_paid',
            questions: [{ id: 'q1', correctIndex: 1 }],
        });
        await setDoc(doc(db, 'quizResults', 'res_1'), {
            uid: 'stu_enrolled',
            courseId: 'course_pub_paid',
            score: 100,
        });
        await setDoc(doc(db, 'payments', 'pay_1'), {
            uid: 'stu_enrolled',
            amount: 1499,
            status: 'captured',
        });
        await setDoc(doc(db, 'paymentOrders', 'ord_1'), {
            uid: 'stu_enrolled',
            amount: 1499,
            status: 'created',
        });
        await setDoc(doc(db, 'paymentWebhookEvents', 'evt_1'), {
            event: 'payment.captured',
        });
        await setDoc(doc(db, 'certificates', 'CERT-1001'), {
            uid: 'stu_enrolled',
            courseId: 'course_pub_paid',
            unlocked: true,
        });
        await setDoc(doc(db, 'directMessages', 'dm_1'), {
            senderId: 'stu_enrolled',
            targetId: 'adm_db',
            text: 'Private DM',
        });
        await setDoc(doc(db, 'assignments', 'asgn_1'), {
            courseId: 'course_pub_paid',
            title: 'Architecture Assignment',
        });
        await setDoc(doc(db, 'assignmentSubmissions', 'asgn_1_stu_enrolled'), {
            assignmentId: 'asgn_1',
            uid: 'stu_enrolled',
        });
        await setDoc(doc(db, 'contacts', 'cnt_1'), {
            name: 'Guest',
            email: 'guest@example.com',
            message: 'Need info',
        });
        await setDoc(doc(db, 'newsletter', 'sub_1'), {
            email: 'sub@example.com',
        });
        await setDoc(doc(db, 'settings', 'catalogSeeded'), {
            status: 'completed',
        });
        await setDoc(doc(db, 'counters', 'students'), {
            nextSeq: 2,
        });
    });
}

test.before(async () => {
    await verifyRunningEmulator();
    const rules = fs.readFileSync(RULES_PATH, 'utf8');
    testEnv = await initializeTestEnvironment({
        projectId: EMULATOR_PROJECT_ID,
        hub: { host: EMULATOR_HOST, port: HUB_PORT },
        firestore: {
            host: EMULATOR_HOST,
            port: FIRESTORE_PORT,
            rules,
        },
    });
});

test.beforeEach(async () => {
    await testEnv.clearFirestore();
    await seedIsolatedFixtureData();
});

test.after(async () => {
    if (testEnv) {
        await testEnv.cleanup();
    }
});

test('Courses collection blocks guests/non-enrolled, hides draft & missing-status, and allows enrolled published + admin reads', async () => {
    const guestDb = testEnv.unauthenticatedContext().firestore();
    const nonEnrolledDb = testEnv.authenticatedContext('stu_non_enrolled').firestore();
    const missingProfileDb = testEnv.authenticatedContext('ghost_user').firestore();
    const enrolledDb = testEnv.authenticatedContext('stu_enrolled').firestore();
    const minimalStuDb = testEnv.authenticatedContext('stu_minimal').firestore();
    const badEnrolledDb = testEnv.authenticatedContext('stu_bad_enrolled').firestore();
    const legacyStuDb = testEnv.authenticatedContext('leg_stu').firestore();
    const legacyMinimalDb = testEnv.authenticatedContext('leg_minimal').firestore();
    const demotedDb = testEnv.authenticatedContext('demoted_user').firestore();
    const adminDbRole = testEnv.authenticatedContext('adm_db').firestore();
    const superAdminDbRole = testEnv.authenticatedContext('sup_db').firestore();
    const legacyAdminDb = testEnv.authenticatedContext('leg_adm').firestore();
    const claimAdminDb = testEnv.authenticatedContext('claim_adm', { role: 'admin' }).firestore();
    const claimSuperAdminDb = testEnv.authenticatedContext('claim_sup', { role: 'superadmin' }).firestore();
    const claimBoolAdminDb = testEnv.authenticatedContext('claim_flag_adm', { admin: true }).firestore();

    // Guest: denied on published, free, draft, missing status, list query, and writes
    await assertFails(getDoc(doc(guestDb, 'courses', 'course_pub_paid')));
    await assertFails(getDoc(doc(guestDb, 'courses', 'course_pub_free')));
    await assertFails(getDoc(doc(guestDb, 'courses', 'course_draft')));
    await assertFails(getDoc(doc(guestDb, 'courses', 'course_missing_status')));
    await assertFails(getDocs(collection(guestDb, 'courses')));
    await assertFails(setDoc(doc(guestDb, 'courses', 'course_new'), { title: 'Hack', status: 'Published' }));

    // Non-enrolled student, missing profile doc, missing fields, wrong enrolledCourses type: denied cleanly
    for (const db of [nonEnrolledDb, missingProfileDb, minimalStuDb, badEnrolledDb, legacyMinimalDb]) {
        await assertFails(getDoc(doc(db, 'courses', 'course_pub_paid')));
        await assertFails(getDoc(doc(db, 'courses', 'course_pub_free')));
        await assertFails(getDoc(doc(db, 'courses', 'course_draft')));
        await assertFails(getDoc(doc(db, 'courses', 'course_missing_status')));
        await assertFails(getDoc(doc(db, 'courses', 'course_bad_types')));
        await assertFails(getDoc(doc(db, 'courses', 'non_existent_course')));
        await assertFails(getDocs(collection(db, 'courses')));
        await assertFails(updateDoc(doc(db, 'courses', 'course_pub_paid'), { price: 0 }));
    }

    // Enrolled student (missing custom claims): allowed ONLY on explicit Published/published docs
    await assertSucceeds(getDoc(doc(enrolledDb, 'courses', 'course_pub_paid')));
    await assertSucceeds(getDoc(doc(enrolledDb, 'courses', 'course_pub_free')));
    await assertFails(getDoc(doc(enrolledDb, 'courses', 'course_draft')));
    await assertFails(getDoc(doc(enrolledDb, 'courses', 'course_missing_status')));
    await assertFails(setDoc(doc(enrolledDb, 'courses', 'course_pub_paid'), { price: 0 }, { merge: true }));

    // Legacy student in users/{uid} (no students doc, missing custom claims): allowed on enrolled published only
    await assertSucceeds(getDoc(doc(legacyStuDb, 'courses', 'course_pub_paid')));
    await assertFails(getDoc(doc(legacyStuDb, 'courses', 'course_pub_free')));
    await assertFails(getDoc(doc(legacyStuDb, 'courses', 'course_draft')));
    await assertFails(getDoc(doc(legacyStuDb, 'courses', 'course_missing_status')));

    // Demoted user: students/{uid} overrides stale legacy users/{uid} admin/enrollment
    await assertFails(getDoc(doc(demotedDb, 'courses', 'course_pub_paid')));
    await assertFails(getDoc(doc(demotedDb, 'courses', 'course_draft')));
    await assertFails(getDoc(doc(demotedDb, 'courses', 'course_missing_status')));

    // Admins & Super Admins (DB roles, legacy users role, custom claims role/admin flag): read all courses, writes denied
    for (const db of [adminDbRole, superAdminDbRole, legacyAdminDb, claimAdminDb, claimSuperAdminDb, claimBoolAdminDb]) {
        await assertSucceeds(getDoc(doc(db, 'courses', 'course_pub_paid')));
        await assertSucceeds(getDoc(doc(db, 'courses', 'course_draft')));
        await assertSucceeds(getDoc(doc(db, 'courses', 'course_missing_status')));
        await assertSucceeds(getDoc(doc(db, 'courses', 'course_bad_types')));
        await assertSucceeds(getDoc(doc(db, 'courses', 'non_existent_course')));
        await assertSucceeds(getDocs(collection(db, 'courses')));
        await assertFails(setDoc(doc(db, 'courses', 'course_pub_paid'), { price: 1 }, { merge: true }));
        await assertFails(deleteDoc(doc(db, 'courses', 'course_draft')));
    }
});

test('Frontend onSnapshot real-time listeners work for announcements, leaderboard, and room-scoped live_chat', async () => {
    const guestDb = testEnv.unauthenticatedContext().firestore();
    const nonEnrolledDb = testEnv.authenticatedContext('stu_non_enrolled').firestore();
    const enrolledDb = testEnv.authenticatedContext('stu_enrolled').firestore();

    function onceSnapshot(q) {
        return new Promise((resolve, reject) => {
            let unsub = () => {};
            unsub = onSnapshot(
                q,
                (snap) => {
                    unsub();
                    resolve(snap);
                },
                (err) => {
                    unsub();
                    reject(err);
                }
            );
        });
    }

    // Announcements onSnapshot (dashboard.html pattern)
    await assertFails(onceSnapshot(query(collection(guestDb, 'announcements'), orderBy('timestamp', 'desc'), limit(10))));
    const annSnap = await assertSucceeds(
        onceSnapshot(query(collection(nonEnrolledDb, 'announcements'), orderBy('timestamp', 'desc'), limit(10)))
    );
    assert.equal(annSnap.size, 1);

    // Leaderboard onSnapshot (leaderboard.html pattern)
    const lbSnap = await assertSucceeds(
        onceSnapshot(query(collection(guestDb, 'leaderboard'), orderBy('score', 'desc'), limit(20)))
    );
    assert.equal(lbSnap.size, 1);
    assert.equal(lbSnap.docs[0].data().email, undefined);

    // Live chat onSnapshot (live-class.html pattern)
    const genSnap = await assertSucceeds(
        onceSnapshot(query(collection(nonEnrolledDb, 'live_chat'), where('roomId', '==', 'general'), orderBy('timestamp', 'asc')))
    );
    assert.equal(genSnap.size, 1);
    await assertFails(
        onceSnapshot(query(collection(nonEnrolledDb, 'live_chat'), where('roomId', '==', 'course_pub_paid'), orderBy('timestamp', 'asc')))
    );
    const enrolledChatSnap = await assertSucceeds(
        onceSnapshot(query(collection(enrolledDb, 'live_chat'), where('roomId', '==', 'course_pub_paid'), orderBy('timestamp', 'asc')))
    );
    assert.equal(enrolledChatSnap.size, 1);
});

test('Live chat respects room membership across frontend queries while denying all client writes', async () => {
    const guestDb = testEnv.unauthenticatedContext().firestore();
    const nonEnrolledDb = testEnv.authenticatedContext('stu_non_enrolled').firestore();
    const missingProfileDb = testEnv.authenticatedContext('ghost_user').firestore();
    const enrolledDb = testEnv.authenticatedContext('stu_enrolled').firestore();
    const minimalStuDb = testEnv.authenticatedContext('stu_minimal').firestore();
    const badEnrolledDb = testEnv.authenticatedContext('stu_bad_enrolled').firestore();
    const legacyStuDb = testEnv.authenticatedContext('leg_stu').firestore();
    const legacyMinimalDb = testEnv.authenticatedContext('leg_minimal').firestore();
    const demotedDb = testEnv.authenticatedContext('demoted_user').firestore();
    const adminDbRole = testEnv.authenticatedContext('adm_db').firestore();
    const superAdminDbRole = testEnv.authenticatedContext('sup_db').firestore();
    const legacyAdminDb = testEnv.authenticatedContext('leg_adm').firestore();

    const chatQuery = (db, roomId) =>
        query(collection(db, 'live_chat'), where('roomId', '==', roomId), orderBy('timestamp', 'asc'));

    // Guest: denied everywhere
    await assertFails(getDoc(doc(guestDb, 'live_chat', 'msg_general')));
    await assertFails(getDocs(chatQuery(guestDb, 'general')));
    await assertFails(getDocs(chatQuery(guestDb, 'course_pub_paid')));
    await assertFails(addDoc(collection(guestDb, 'live_chat'), { roomId: 'general', text: 'spam' }));

    // Authenticated non-enrolled & ghost users: allowed in general, denied in course rooms & malformed docs
    for (const db of [nonEnrolledDb, missingProfileDb]) {
        const genSnap = await assertSucceeds(getDocs(chatQuery(db, 'general')));
        assert.equal(genSnap.size, 1);
        await assertSucceeds(getDoc(doc(db, 'live_chat', 'msg_general')));
        await assertFails(getDocs(chatQuery(db, 'course_pub_paid')));
        await assertFails(getDoc(doc(db, 'live_chat', 'msg_course_pub')));
        await assertFails(getDoc(doc(db, 'live_chat', 'msg_course_draft')));
        await assertFails(getDoc(doc(db, 'live_chat', 'msg_course_missing')));
        await assertFails(getDoc(doc(db, 'live_chat', 'msg_missing_room')));
        await assertFails(addDoc(collection(db, 'live_chat'), { roomId: 'general', text: 'spoof' }));
    }

    // Enrolled student: allowed in general & enrolled Published course room, denied in draft/missing-status rooms
    await assertSucceeds(getDocs(chatQuery(enrolledDb, 'general')));
    const courseChatSnap = await assertSucceeds(getDocs(chatQuery(enrolledDb, 'course_pub_paid')));
    assert.equal(courseChatSnap.size, 1);
    await assertFails(getDocs(chatQuery(enrolledDb, 'course_draft')));
    await assertFails(getDocs(chatQuery(enrolledDb, 'course_missing_status')));
    await assertFails(getDoc(doc(enrolledDb, 'live_chat', 'msg_missing_room')));
    await assertFails(addDoc(collection(enrolledDb, 'live_chat'), { roomId: 'course_pub_paid', text: 'client bypass' }));

    // Legacy enrolled student: allowed in general & course_pub_paid
    await assertSucceeds(getDocs(chatQuery(legacyStuDb, 'general')));
    await assertSucceeds(getDocs(chatQuery(legacyStuDb, 'course_pub_paid')));

    // Demoted legacy user: allowed in general only; denied in course_pub_paid
    await assertSucceeds(getDocs(chatQuery(demotedDb, 'general')));
    await assertFails(getDocs(chatQuery(demotedDb, 'course_pub_paid')));

    // Admins & Super Admins & Legacy Admins: allowed to read all rooms, writes remain backend-only
    for (const db of [adminDbRole, superAdminDbRole, legacyAdminDb]) {
        await assertSucceeds(getDocs(chatQuery(db, 'general')));
        await assertSucceeds(getDocs(chatQuery(db, 'course_pub_paid')));
        await assertSucceeds(getDocs(chatQuery(db, 'course_draft')));
        await assertSucceeds(getDocs(chatQuery(db, 'course_missing_status')));
        await assertSucceeds(getDoc(doc(db, 'live_chat', 'msg_missing_room')));
        await assertSucceeds(getDocs(collection(db, 'live_chat')));
        await assertFails(addDoc(collection(db, 'live_chat'), { roomId: 'general', text: 'direct write' }));
    }
});

test('Announcements, leaderboard, and reviews match frontend queries and keep reviews/writes locked down', async () => {
    const guestDb = testEnv.unauthenticatedContext().firestore();
    const studentDb = testEnv.authenticatedContext('stu_non_enrolled').firestore();
    const enrolledDb = testEnv.authenticatedContext('stu_enrolled').firestore();
    const legacyStuDb = testEnv.authenticatedContext('leg_stu').firestore();
    const adminDb = testEnv.authenticatedContext('adm_db').firestore();
    const superAdminDb = testEnv.authenticatedContext('sup_db').firestore();

    const annQuery = (db) => query(collection(db, 'announcements'), orderBy('timestamp', 'desc'), limit(10));
    const lbQuery = (db) => query(collection(db, 'leaderboard'), orderBy('score', 'desc'), limit(20));

    // Announcements: guest denied; signed-in students & admins allowed via dashboard query; all writes denied
    await assertFails(getDoc(doc(guestDb, 'announcements', 'ann_1')));
    await assertFails(getDocs(annQuery(guestDb)));
    for (const db of [studentDb, enrolledDb, legacyStuDb, adminDb, superAdminDb]) {
        const snap = await assertSucceeds(getDocs(annQuery(db)));
        assert.equal(snap.size, 1);
        await assertSucceeds(getDoc(doc(db, 'announcements', 'ann_1')));
        await assertFails(addDoc(collection(db, 'announcements'), { title: 'Fake' }));
        await assertFails(deleteDoc(doc(db, 'announcements', 'ann_1')));
    }

    // Leaderboard: public read allowed via leaderboard.html query; all writes denied
    for (const db of [guestDb, studentDb, enrolledDb, legacyStuDb, adminDb, superAdminDb]) {
        const snap = await assertSucceeds(getDocs(lbQuery(db)));
        assert.equal(snap.size, 1);
        await assertSucceeds(getDoc(doc(db, 'leaderboard', 'stu_enrolled')));
        await assertFails(setDoc(doc(db, 'leaderboard', 'stu_enrolled'), { score: 999999 }, { merge: true }));
    }

    // Reviews: direct Firestore read and write completely denied (served publicly via Backend API without uid)
    for (const db of [guestDb, studentDb, enrolledDb, legacyStuDb, adminDb, superAdminDb]) {
        await assertFails(getDoc(doc(db, 'reviews', 'rev_1')));
        await assertFails(getDocs(collection(db, 'reviews')));
        await assertFails(addDoc(collection(db, 'reviews'), { rating: 5, comment: 'Bypass' }));
        await assertFails(deleteDoc(doc(db, 'reviews', 'rev_1')));
    }
});

test('Private, financial, legacy user, administrative, and unlisted collections deny all client reads & writes', async () => {
    const contexts = [
        { role: 'guest', db: testEnv.unauthenticatedContext().firestore() },
        { role: 'student', db: testEnv.authenticatedContext('stu_non_enrolled').firestore() },
        { role: 'enrolled_student', db: testEnv.authenticatedContext('stu_enrolled').firestore() },
        { role: 'legacy_student', db: testEnv.authenticatedContext('leg_stu').firestore() },
        { role: 'admin_db', db: testEnv.authenticatedContext('adm_db').firestore() },
        { role: 'superadmin_claim', db: testEnv.authenticatedContext('claim_sup', { role: 'superadmin' }).firestore() },
        { role: 'legacy_admin', db: testEnv.authenticatedContext('leg_adm').firestore() },
    ];

    const lockedTargets = [
        ['students', 'stu_enrolled'],
        ['users', 'leg_stu'],
        ['student_progress', 'stu_enrolled_course_pub_paid'],
        ['student_notes', 'stu_enrolled_course_pub_paid'],
        ['quizzes', 'course_pub_paid'],
        ['quizResults', 'res_1'],
        ['payments', 'pay_1'],
        ['paymentOrders', 'ord_1'],
        ['paymentWebhookEvents', 'evt_1'],
        ['certificates', 'CERT-1001'],
        ['directMessages', 'dm_1'],
        ['assignments', 'asgn_1'],
        ['assignmentSubmissions', 'asgn_1_stu_enrolled'],
        ['contacts', 'cnt_1'],
        ['newsletter', 'sub_1'],
        ['settings', 'catalogSeeded'],
        ['counters', 'students'],
        ['unlisted_collection', 'doc_1'],
    ];

    for (const { db } of contexts) {
        for (const [colName, docId] of lockedTargets) {
            await assertFails(getDoc(doc(db, colName, docId)));
            await assertFails(getDocs(collection(db, colName)));
            await assertFails(setDoc(doc(db, colName, docId), { tampered: true }, { merge: true }));
            await assertFails(deleteDoc(doc(db, colName, docId)));
        }
    }
});
