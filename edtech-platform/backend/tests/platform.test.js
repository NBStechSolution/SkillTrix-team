const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');

process.env.NODE_ENV = 'test';
process.env.ALLOW_DEMO_PAYMENTS = 'true';
delete process.env.RAZORPAY_KEY_ID;
delete process.env.RAZORPAY_KEY_SECRET;

const { setTestAdapters, resetAdapters } = require('../config/firebase');
const { createMockFirestore, createMockAuth } = require('./mockStore');
const { createVerifyToken } = require('../middleware/authMiddleware');
const { createVerifyAdmin } = require('../middleware/adminMiddleware');
const calculateRank = require('../services/rankCalculator');
const paymentService = require('../services/paymentService');
const { gradeQuizSubmission } = require('../controllers/quizController');
const { getCertificateOutputPath } = require('../services/certificateGenerator');
const { attachSocketHandlers } = require('../services/socketHandler');
const { createServerApp } = require('../server');

test('calculateRank classifies all score tiers accurately', () => {
    assert.equal(calculateRank(0), 'Fail');
    assert.equal(calculateRank(39), 'Fail');
    assert.equal(calculateRank(40), 'Bronze');
    assert.equal(calculateRank(59), 'Bronze');
    assert.equal(calculateRank(60), 'Silver');
    assert.equal(calculateRank(79), 'Silver');
    assert.equal(calculateRank(80), 'Gold');
    assert.equal(calculateRank(94), 'Gold');
    assert.equal(calculateRank(95), 'Platinum');
    assert.equal(calculateRank(100), 'Platinum');
});

test('paymentService computes GST and referral discount accurately and checks signatures strictly', () => {
    const base = paymentService.computeOrderTotals(1999, false);
    assert.equal(base.basePrice, 1999);
    assert.equal(base.tax, 360);
    assert.equal(base.discount, 0);
    assert.equal(base.total, 2359);

    const discounted = paymentService.computeOrderTotals(1999, true);
    assert.equal(discounted.discount, 100);
    assert.equal(discounted.total, 2259);

    const demoSecret = 'unit_test_secret_123';
    const sig = paymentService.generateDemoSignature('order_1', 'pay_1', demoSecret);
    assert.equal(paymentService.verifyPaymentSignature('order_1', 'pay_1', sig, demoSecret), true);
    assert.equal(paymentService.verifyPaymentSignature('order_1', 'pay_1', 'wrong_sig', demoSecret), false);
    assert.equal(paymentService.verifyPaymentSignature('order_1', 'pay_2', sig, demoSecret), false);
});

test('gradeQuizSubmission computes percentage from stored questions', () => {
    const questions = [
        { id: 'q1', correctIndex: 1 },
        { id: 'q2', correctIndex: 2 },
        { id: 'q3', correctIndex: 0 },
        { id: 'q4', correctIndex: 3 },
    ];
    assert.deepEqual(gradeQuizSubmission(questions, { q1: 1, q2: 2, q3: 1, q4: 3 }), {
        score: 75,
        correctCount: 3,
        totalQuestions: 4,
    });
    assert.deepEqual(gradeQuizSubmission(questions, [1, 2, 0, 3]), {
        score: 100,
        correctCount: 4,
        totalQuestions: 4,
    });
});

test('verifyToken and verifyAdmin enforce auth and check students collection', async () => {
    const mockDb = createMockFirestore();
    await mockDb.collection('students').doc('admin_1').set({ uid: 'admin_1', role: 'admin' });
    await mockDb.collection('students').doc('stu_1').set({ uid: 'stu_1', role: 'student' });

    const mockAuth = createMockAuth({
        'tok-admin': { uid: 'admin_1', email: 'admin@skilltrix.dev' },
        'tok-student': { uid: 'stu_1', email: 'stu@skilltrix.dev' },
        'tok-ghost': { uid: 'ghost_1', email: 'ghost@skilltrix.dev' },
    });

    const verifyToken = createVerifyToken(() => mockAuth);
    const verifyAdmin = createVerifyAdmin(() => mockDb);

    function makeRes() {
        return {
            statusCode: 200,
            body: null,
            status(code) { this.statusCode = code; return this; },
            json(payload) { this.body = payload; return this; },
        };
    }

    const res1 = makeRes();
    await verifyToken({ headers: {} }, res1, () => { throw new Error('Should not call next'); });
    assert.equal(res1.statusCode, 401);

    const reqStu = { headers: { authorization: 'Bearer tok-student' } };
    const res2 = makeRes();
    let tokenPassed = false;
    await verifyToken(reqStu, res2, () => { tokenPassed = true; });
    assert.equal(tokenPassed, true);
    await verifyAdmin(reqStu, res2, () => { throw new Error('Student should not pass verifyAdmin'); });
    assert.equal(res2.statusCode, 403);

    const reqGhost = { user: { uid: 'ghost_1' } };
    const resGhost = makeRes();
    await verifyAdmin(reqGhost, resGhost, () => { throw new Error('Ghost should not pass verifyAdmin'); });
    assert.equal(resGhost.statusCode, 404);

    const reqAdmin = { headers: { authorization: 'Bearer tok-admin' } };
    const resAdmin = makeRes();
    let adminPassed = false;
    await verifyToken(reqAdmin, resAdmin, () => {});
    await verifyAdmin(reqAdmin, resAdmin, () => { adminPassed = true; });
    assert.equal(adminPassed, true);
});

test('Socket.io handler enforces auth, room-scoped polls/whiteboard, and targeted DMs', async () => {
    const mockDb = createMockFirestore();
    await mockDb.collection('students').doc('u_admin').set({ uid: 'u_admin', displayName: 'Instructor', role: 'admin' });
    await mockDb.collection('students').doc('u_s1').set({ uid: 'u_s1', displayName: 'Student One', role: 'student', enrolledCourses: ['course_1'] });
    await mockDb.collection('students').doc('u_s2').set({ uid: 'u_s2', displayName: 'Student Two', role: 'student' });

    const mockAuth = createMockAuth({
        't_admin': { uid: 'u_admin', email: 'admin@skilltrix.dev' },
        't_s1': { uid: 'u_s1', email: 's1@skilltrix.dev' },
        't_s2': { uid: 'u_s2', email: 's2@skilltrix.dev' },
    });

    setTestAdapters({ db: mockDb, auth: mockAuth });

    try {
        const middlewares = [];
        let connectionCb = null;
        const socketsById = new Map();
        const rooms = new Map();

        function makeFakeIo() {
            return {
                use(fn) { middlewares.push(fn); },
                on(evt, cb) { if (evt === 'connection') connectionCb = cb; },
                emit(evt, data) {
                    for (const s of socketsById.values()) s.received.push({ evt, data });
                },
                to(target) {
                    return {
                        emit(evt, data) {
                            if (socketsById.has(target)) {
                                socketsById.get(target).received.push({ evt, data });
                            } else if (rooms.has(target)) {
                                for (const s of rooms.get(target)) {
                                    s.received.push({ evt, data });
                                }
                            }
                        },
                    };
                },
            };
        }

        function makeFakeSocket(id, token) {
            const handlers = {};
            const s = {
                id,
                handshake: { auth: token ? { token } : {} },
                received: [],
                handlers,
                on(evt, cb) { handlers[evt] = cb; },
                emit(evt, data) { s.received.push({ evt, data }); },
                join(room) {
                    if (!rooms.has(room)) rooms.set(room, new Set());
                    rooms.get(room).add(s);
                },
                leave(room) {
                    rooms.get(room)?.delete(s);
                },
                to(room) {
                    return {
                        emit(evt, data) {
                            for (const member of (rooms.get(room) || [])) {
                                if (member.id !== s.id) member.received.push({ evt, data });
                            }
                        },
                    };
                },
                async trigger(evt, payload) {
                    if (handlers[evt]) await handlers[evt](payload);
                },
            };
            return s;
        }

        const io = makeFakeIo();
        attachSocketHandlers(io);

        // Unauthenticated handshake rejected
        const unauthSock = makeFakeSocket('sock_bad', null);
        let authErr = null;
        await middlewares[0](unauthSock, (err) => { authErr = err; });
        assert.ok(authErr instanceof Error);

        // Connect Admin, Student 1, Student 2
        const adminSock = makeFakeSocket('sock_admin', 't_admin');
        const s1Sock = makeFakeSocket('sock_s1', 't_s1');
        const s2Sock = makeFakeSocket('sock_s2', 't_s2');

        for (const sock of [adminSock, s1Sock, s2Sock]) {
            let err = null;
            await middlewares[0](sock, (e) => { err = e; });
            assert.equal(err, undefined);
            socketsById.set(sock.id, sock);
            connectionCb(sock);
        }

        // Join room course_1 (Admin & S1 only; S2 stays out)
        await adminSock.trigger('join_class', { roomId: 'course_1' });
        await s1Sock.trigger('join_class', { roomId: 'course_1' });

        // Student cannot launch poll; Admin can
        await s1Sock.trigger('launch_poll', { roomId: 'course_1', q: 'Hack?', options: [{ text: 'A' }, { text: 'B' }] });
        assert.equal(s1Sock.received.filter((m) => m.evt === 'poll_sync').length, 0);

        await adminSock.trigger('launch_poll', {
            roomId: 'course_1',
            id: 'poll_1',
            q: 'Ready?',
            options: [{ text: 'Yes' }, { text: 'No' }],
        });
        const s1Polls = s1Sock.received.filter((m) => m.evt === 'poll_sync');
        const s2Polls = s2Sock.received.filter((m) => m.evt === 'poll_sync');
        assert.equal(s1Polls.length, 1);
        assert.equal(s2Polls.length, 0); // Room isolated!

        // Duplicate voting prevented
        await s1Sock.trigger('vote_poll', { roomId: 'course_1', optionIndex: 0 });
        await s1Sock.trigger('vote_poll', { roomId: 'course_1', optionIndex: 0 });
        const latestPoll = s1Sock.received.filter((m) => m.evt === 'poll_sync').pop().data;
        assert.equal(latestPoll.options[0].votes, 1);

        // Private DM between Admin and S1 is NOT received by S2
        await adminSock.trigger('private_message', { targetId: 'u_s1', text: 'Secret feedback' });
        const s1Dms = s1Sock.received.filter((m) => m.evt === 'private_message');
        const s2Dms = s2Sock.received.filter((m) => m.evt === 'private_message');
        assert.equal(s1Dms.length, 1);
        assert.equal(s1Dms[0].data.text, 'Secret feedback');
        assert.equal(s1Dms[0].data.senderId, 'u_admin');
        assert.equal(s2Dms.length, 0);
    } finally {
        resetAdapters();
    }
});

test('End-to-end HTTP API flow: auth, courses, progress, checkout, quiz, certificates, reviews, DMs & admin stats', async () => {
    const mockDb = createMockFirestore();
    const mockAuth = createMockAuth({
        'admin-token': { uid: 'uid_admin', email: 'admin@skilltrix.dev', name: 'Lead Admin' },
        'student-token': { uid: 'uid_student', email: 'student@skilltrix.dev', name: 'Asha Rao' },
    });

    await mockDb.collection('students').doc('uid_admin').set({
        uid: 'uid_admin',
        email: 'admin@skilltrix.dev',
        displayName: 'Lead Admin',
        role: 'admin',
        studentId: 'STU-00001',
    });

    setTestAdapters({ db: mockDb, auth: mockAuth });

    const { server } = createServerApp();
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}`;
    const generatedCertFiles = [];

    try {
        // 1. Health & static HTML serving
        const health = await fetch(`${baseUrl}/api/health`);
        assert.equal(health.status, 200);
        const homeRes = await fetch(`${baseUrl}/frontend/public/index.html`);
        assert.equal(homeRes.status, 200);
        const adminPageRes = await fetch(`${baseUrl}/admin-panel/admin-dashboard.html`);
        assert.equal(adminPageRes.status, 200);

        // 2. Register student using token (ignoring spoofed body uid)
        const regRes = await fetch(`${baseUrl}/api/auth/register`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
            body: JSON.stringify({ uid: 'spoofed_uid', displayName: 'Asha Rao', phone: '+91 9876543210' }),
        });
        assert.equal(regRes.status, 201);
        const regJson = await regRes.json();
        assert.equal(regJson.data.uid, 'uid_student');
        assert.equal(regJson.data.myReferralCode, 'ASHA210');

        // Reject self-referral
        const selfRefRes = await fetch(`${baseUrl}/api/auth/referral/ASHA210`, {
            headers: { Authorization: 'Bearer student-token' },
        });
        assert.equal(selfRefRes.status, 404);

        // 3. Admin CRUD course & student forbidden
        const forbidCourse = await fetch(`${baseUrl}/api/courses`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
            body: JSON.stringify({ title: 'Hack', description: 'X', category: 'Web Dev', price: 100, instructor: 'X' }),
        });
        assert.equal(forbidCourse.status, 403);

        const newCourseRes = await fetch(`${baseUrl}/api/courses`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer admin-token' },
            body: JSON.stringify({ title: 'Temp Course', description: 'Desc', category: 'Web Dev', price: 500, instructor: 'Admin' }),
        });
        assert.equal(newCourseRes.status, 201);
        const createdCourse = await newCourseRes.json();

        const updCourseRes = await fetch(`${baseUrl}/api/courses/${createdCourse.id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer admin-token' },
            body: JSON.stringify({ price: 750 }),
        });
        assert.equal(updCourseRes.status, 200);

        const delCourseRes = await fetch(`${baseUrl}/api/courses/${createdCourse.id}`, {
            method: 'DELETE',
            headers: { Authorization: 'Bearer admin-token' },
        });
        assert.equal(delCourseRes.status, 200);

        const catalogRes = await fetch(`${baseUrl}/api/courses`);
        assert.equal(catalogRes.status, 200);
        const catalogJson = await catalogRes.json();
        assert.ok(catalogJson.data.length >= 3);

        // 4. Create checkout order with promo referral code (server ignores client amount)
        const orderRes = await fetch(`${baseUrl}/api/payments/create-order`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
            body: JSON.stringify({ courseId: 'course_1', amount: 1, referralCode: 'SKILLTRIX100' }),
        });
        assert.equal(orderRes.status, 200);
        const orderJson = await orderRes.json();
        assert.equal(orderJson.data.pricing.total, 2259);
        assert.equal(orderJson.data.demoMode, true);

        // 5. Reject tampered payment signature, accept genuine signature
        const badVerify = await fetch(`${baseUrl}/api/payments/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
            body: JSON.stringify({
                razorpay_order_id: orderJson.data.id,
                razorpay_payment_id: orderJson.data.demoPaymentId,
                razorpay_signature: 'tampered',
            }),
        });
        assert.equal(badVerify.status, 400);

        const goodVerify = await fetch(`${baseUrl}/api/payments/verify`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
            body: JSON.stringify({
                razorpay_order_id: orderJson.data.id,
                razorpay_payment_id: orderJson.data.demoPaymentId,
                razorpay_signature: orderJson.data.demoSignature,
            }),
        });
        assert.equal(goodVerify.status, 200);

        // 6. Course progress & notes
        const progRes = await fetch(`${baseUrl}/api/courses/course_1/progress`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
            body: JSON.stringify({ completedLessonId: 'course_1_lesson_1', lastLessonId: 'course_1_lesson_1', timestamp: 45 }),
        });
        assert.equal(progRes.status, 200);
        const progJson = await progRes.json();
        assert.equal(progJson.data.progressPercent, 33);

        const notesRes = await fetch(`${baseUrl}/api/courses/course_1/notes`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
            body: JSON.stringify({ content: 'Event loop notes' }),
        });
        assert.equal(notesRes.status, 200);

        // 7. Quiz questions strip correctIndex; server grades submission & updates leaderboard
        const quizQRes = await fetch(`${baseUrl}/api/quizzes/course_1/questions`, {
            headers: { Authorization: 'Bearer student-token' },
        });
        assert.equal(quizQRes.status, 200);
        const quizQJson = await quizQRes.json();
        assert.equal(quizQJson.data.questions[0].correctIndex, undefined);

        const submitQuizRes = await fetch(`${baseUrl}/api/quizzes/submit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
            body: JSON.stringify({
                courseId: 'course_1',
                score: 0,
                answers: { q1: 1, q2: 1, q3: 1, q4: 1, q5: 1 },
            }),
        });
        assert.equal(submitQuizRes.status, 200);
        const submitQuizJson = await submitQuizRes.json();
        assert.equal(submitQuizJson.data.score, 100);
        assert.equal(submitQuizJson.data.rank, 'Platinum');
        assert.equal(submitQuizJson.data.passed, true);

        const lbRes = await fetch(`${baseUrl}/api/leaderboard`);
        assert.equal(lbRes.status, 200);
        const lbJson = await lbRes.json();
        assert.equal(lbJson.data[0].name, 'Asha Rao');
        assert.equal(lbJson.data[0].score, 100);

        // 8. Request certificate -> pending -> verify returns 404 -> admin unlock -> verify returns 200 & PDF downloads
        const reqCertRes = await fetch(`${baseUrl}/api/certificates/request`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
            body: JSON.stringify({ courseId: 'course_1' }),
        });
        assert.equal(reqCertRes.status, 201);
        const reqCertJson = await reqCertRes.json();
        const certId = reqCertJson.certificateId;
        generatedCertFiles.push(getCertificateOutputPath(certId));

        const verifyPending = await fetch(`${baseUrl}/api/certificates/verify/${certId}`);
        assert.equal(verifyPending.status, 404);

        const unlockRes = await fetch(`${baseUrl}/api/certificates/${certId}/unlock`, {
            method: 'POST',
            headers: { Authorization: 'Bearer admin-token' },
        });
        assert.equal(unlockRes.status, 200);

        const verifyUnlocked = await fetch(`${baseUrl}/api/certificates/verify/${certId}`);
        assert.equal(verifyUnlocked.status, 200);
        const verifyUnlockedJson = await verifyUnlocked.json();
        assert.equal(verifyUnlockedJson.verified, true);
        assert.equal(verifyUnlockedJson.data.studentName, 'Asha Rao');

        const dlRes = await fetch(`${baseUrl}/api/certificates/${certId}/download`, {
            headers: { Authorization: 'Bearer student-token' },
        });
        assert.equal(dlRes.status, 200);
        const pdfBytes = Buffer.from(await dlRes.arrayBuffer());
        assert.equal(pdfBytes.slice(0, 5).toString('utf8'), '%PDF-');

        // 9. Reviews, Direct Messages, Dashboard, Contact, Newsletter & Admin Stats
        const revRes = await fetch(`${baseUrl}/api/reviews`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
            body: JSON.stringify({ courseId: 'course_1', rating: 5, comment: 'Great bootcamp!' }),
        });
        assert.equal(revRes.status, 201);

        const msgSend = await fetch(`${baseUrl}/api/messages/uid_admin`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: 'Bearer student-token' },
            body: JSON.stringify({ text: 'Hello Instructor!' }),
        });
        assert.equal(msgSend.status, 201);

        const msgHist = await fetch(`${baseUrl}/api/messages/uid_student`, {
            headers: { Authorization: 'Bearer admin-token' },
        });
        assert.equal(msgHist.status, 200);
        const msgHistJson = await msgHist.json();
        assert.equal(msgHistJson.data[0].text, 'Hello Instructor!');

        const dashRes = await fetch(`${baseUrl}/api/students/dashboard`, {
            headers: { Authorization: 'Bearer student-token' },
        });
        assert.equal(dashRes.status, 200);
        const dashJson = await dashRes.json();
        assert.equal(dashJson.data.stats.enrolledCount, 1);
        assert.equal(dashJson.data.stats.certificatesCount, 1);
        assert.equal(dashJson.data.stats.averageScore, 100);

        const contactRes = await fetch(`${baseUrl}/api/contact`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: 'Asha', email: 'asha@example.com', message: 'Question' }),
        });
        assert.equal(contactRes.status, 201);

        const newsRes = await fetch(`${baseUrl}/api/newsletter`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'asha@example.com' }),
        });
        assert.equal(newsRes.status, 201);

        const statsRes = await fetch(`${baseUrl}/api/admin/stats`, {
            headers: { Authorization: 'Bearer admin-token' },
        });
        assert.equal(statsRes.status, 200);
        const statsJson = await statsRes.json();
        assert.equal(statsJson.data.totalRevenue, 2259);
        assert.equal(statsJson.data.certificatesIssued, 1);
        assert.equal(statsJson.data.activeStudents, 1);
    } finally {
        server.close();
        resetAdapters();
        for (const p of generatedCertFiles) {
            if (fs.existsSync(p)) fs.unlinkSync(p);
        }
    }
});
