const { getAuth, getDb, serverTimestamp } = require('../config/firebase');
const studentModel = require('../../database/students/studentProfile');
const courseModel = require('../../database/courses/courseModel');
const { hasAdminPrivileges } = require('../middleware/adminMiddleware');
const messageController = require('../controllers/messageController');

const MAX_STROKES_PER_ROOM = 2000;

function sanitizeRoomId(roomId) {
    const clean = String(roomId || 'general').replace(/[^a-zA-Z0-9_-]/g, '');
    return clean || 'general';
}

function serializePoll(poll) {
    if (!poll) return null;
    return {
        id: poll.id,
        q: poll.q,
        options: poll.options,
        roomId: poll.roomId,
    };
}

async function isAuthorizedForRoom(socketUser, roomId) {
    if (!roomId || roomId === 'general') return true;
    if (socketUser.role === 'admin' || socketUser.role === 'superadmin') return true;

    let enrolled = Array.isArray(socketUser.enrolledCourses) && socketUser.enrolledCourses.includes(roomId);
    if (!enrolled) {
        try {
            const latest = await studentModel.getStudentProfile(socketUser.uid);
            if (latest) {
                socketUser.role = latest.role || socketUser.role;
                socketUser.enrolledCourses = Array.isArray(latest.enrolledCourses) ? latest.enrolledCourses : [];
                if (socketUser.role === 'admin' || socketUser.role === 'superadmin') return true;
                enrolled = socketUser.enrolledCourses.includes(roomId);
            }
        } catch (_) {}
    }
    if (!enrolled) return false;

    try {
        const course = await courseModel.getCourseById(roomId);
        if (course && !courseModel.isPublishedStatus(course.status)) {
            return false;
        }
    } catch (_) {}

    return true;
}

function attachSocketHandlers(io) {
    const connectedUsers = new Map(); // socketId -> { uid, name, role, socketId, roomId }
    const userSockets = new Map();    // uid -> Set<socketId>
    const roomPolls = new Map();      // roomId -> { id, q, options, voters: Set<uid> }
    const roomBoards = new Map();     // roomId -> Array<stroke>

    function broadcastPresence() {
        const byUid = new Map();
        for (const u of connectedUsers.values()) {
            byUid.set(u.uid, { uid: u.uid, name: u.name, role: u.role });
        }
        io.emit('presence_update', Array.from(byUid.values()));
    }

    function broadcastRoomViewers(roomId) {
        const viewers = new Set();
        for (const u of connectedUsers.values()) {
            if (u.roomId === roomId) viewers.add(u.uid);
        }
        io.to(`class:${roomId}`).emit('room_viewers', { roomId, count: viewers.size });
    }

    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth?.token;
            if (!token) {
                return next(new Error('Authentication token required'));
            }

            const authInstance = getAuth();
            if (!authInstance) {
                return next(new Error('Authentication service unavailable'));
            }

            const decoded = await authInstance.verifyIdToken(token);
            let profile = null;
            try {
                profile = await studentModel.getStudentProfile(decoded.uid);
            } catch (_) {
                profile = null;
            }
            const adminCheck = await hasAdminPrivileges(decoded).catch(() => ({ isAdmin: false }));
            const resolvedRole = adminCheck.isAdmin
                ? (adminCheck.role || 'admin')
                : (profile?.role || 'student');

            socket.user = {
                uid: decoded.uid,
                email: decoded.email || '',
                name: profile?.displayName || decoded.name || decoded.email?.split('@')[0] || 'Student',
                role: resolvedRole,
                enrolledCourses: Array.isArray(profile?.enrolledCourses) ? profile.enrolledCourses : [],
            };
            return next();
        } catch (err) {
            return next(new Error('Invalid authentication token'));
        }
    });

    io.on('connection', (socket) => {
        const user = socket.user;
        connectedUsers.set(socket.id, {
            uid: user.uid,
            name: user.name,
            role: user.role,
            socketId: socket.id,
            roomId: null,
        });

        if (!userSockets.has(user.uid)) {
            userSockets.set(user.uid, new Set());
        }
        userSockets.get(user.uid).add(socket.id);
        broadcastPresence();

        socket.on('user_join', () => {
            broadcastPresence();
        });

        socket.on('join_class', async (payload = {}) => {
            const roomId = sanitizeRoomId(payload.roomId || payload.courseId);
            const allowed = await isAuthorizedForRoom(user, roomId);
            if (!allowed) {
                socket.emit('class_access_denied', {
                    roomId,
                    error: 'You must be enrolled in this course to join its live classroom.',
                });
                return;
            }

            const prev = connectedUsers.get(socket.id);
            if (prev && prev.roomId) {
                socket.leave(`class:${prev.roomId}`);
                const oldRoom = prev.roomId;
                prev.roomId = null;
                broadcastRoomViewers(oldRoom);
            }

            socket.join(`class:${roomId}`);
            if (prev) prev.roomId = roomId;

            const strokes = roomBoards.get(roomId) || [];
            if (strokes.length > 0) {
                socket.emit('whiteboard_history', strokes);
            }

            const activePoll = roomPolls.get(roomId);
            if (activePoll) {
                socket.emit('poll_sync', serializePoll(activePoll));
            }

            broadcastRoomViewers(roomId);
        });

        socket.on('draw_line', (data = {}) => {
            const info = connectedUsers.get(socket.id);
            const roomId = sanitizeRoomId(data.roomId || info?.roomId);
            if (!info || info.roomId !== roomId) return;
            const rawWidth = Number(data.width);
            const stroke = {
                x0: Number(data.x0),
                y0: Number(data.y0),
                x1: Number(data.x1),
                y1: Number(data.y1),
                color: String(data.color || '#000000'),
                width: Number.isFinite(rawWidth) ? Math.max(1, Math.min(28, rawWidth)) : 3,
                erase: Boolean(data.erase),
            };
            if (!roomBoards.has(roomId)) roomBoards.set(roomId, []);
            const history = roomBoards.get(roomId);
            history.push(stroke);
            if (history.length > MAX_STROKES_PER_ROOM) {
                history.shift();
            }

            socket.to(`class:${roomId}`).emit('draw_line', stroke);
        });

        socket.on('clear_board', (payload = {}) => {
            if (user.role !== 'admin' && user.role !== 'superadmin') return;
            const info = connectedUsers.get(socket.id);
            const roomId = sanitizeRoomId(payload.roomId || info?.roomId);
            roomBoards.set(roomId, []);
            io.to(`class:${roomId}`).emit('clear_board');
        });

        socket.on('launch_poll', (pollData = {}) => {
            if (user.role !== 'admin' && user.role !== 'superadmin') return;
            const info = connectedUsers.get(socket.id);
            const roomId = sanitizeRoomId(pollData.roomId || info?.roomId);
            if (!pollData.q || !Array.isArray(pollData.options) || pollData.options.length < 2) return;

            const poll = {
                id: String(pollData.id || Date.now()),
                roomId,
                q: String(pollData.q),
                options: pollData.options.map((o) => ({ text: String(o.text || ''), votes: 0 })),
                voters: new Set(),
            };
            roomPolls.set(roomId, poll);
            io.to(`class:${roomId}`).emit('poll_sync', serializePoll(poll));
        });

        socket.on('close_poll', (payload = {}) => {
            if (user.role !== 'admin' && user.role !== 'superadmin') return;
            const info = connectedUsers.get(socket.id);
            const roomId = sanitizeRoomId(payload.roomId || info?.roomId);
            roomPolls.delete(roomId);
            io.to(`class:${roomId}`).emit('poll_sync', null);
        });

        socket.on('vote_poll', (payload) => {
            const info = connectedUsers.get(socket.id);
            const optionIndex = typeof payload === 'number' ? payload : payload?.optionIndex;
            const roomId = sanitizeRoomId((typeof payload === 'object' && payload?.roomId) || info?.roomId);
            if (!info || info.roomId !== roomId) return;
            const poll = roomPolls.get(roomId);
            if (!poll || poll.voters.has(user.uid)) return;
            if (!poll.options[optionIndex]) return;

            poll.voters.add(user.uid);
            poll.options[optionIndex].votes += 1;
            io.to(`class:${roomId}`).emit('poll_sync', serializePoll(poll));
        });

        socket.on('live_chat_message', async (payload = {}) => {
            const info = connectedUsers.get(socket.id);
            const roomId = sanitizeRoomId(payload.roomId || info?.roomId);
            const allowed = await isAuthorizedForRoom(user, roomId);
            if (!allowed) {
                socket.emit('class_access_denied', {
                    roomId,
                    error: 'You must be enrolled in this course to participate in this chat room.',
                });
                return;
            }
            const text = String(payload.text || '').trim();
            if (!text) return;

            const isInstructor = user.role === 'admin' || user.role === 'superadmin';
            const msg = {
                roomId,
                uid: user.uid,
                senderName: user.name,
                role: user.role,
                color: isInstructor ? 'var(--stx-danger-ink)' : 'var(--primary-ink)',
                text,
                time: Date.now(),
            };

            io.to(`class:${roomId}`).emit('live_chat_message', msg);

            try {
                const db = getDb();
                if (db) {
                    await db.collection('live_chat').add({
                        ...msg,
                        timestamp: serverTimestamp(),
                    });
                }
            } catch (err) {
                console.warn('Live chat persistence error:', err.message);
            }
        });

        socket.on('private_message', async (payload = {}) => {
            const targetId = String(payload.targetId || '').trim();
            const text = String(payload.text || '').trim();
            if (!targetId || !text) {
                socket.emit('private_message_error', { error: 'Recipient and message text are required.' });
                return;
            }
            if (targetId === user.uid) {
                socket.emit('private_message_error', { error: 'Cannot send a direct message to yourself.' });
                return;
            }

            try {
                const saved = await messageController.saveDirectMessage({
                    senderId: user.uid,
                    senderName: user.name,
                    targetId,
                    text,
                });

                const targets = new Set([
                    ...(userSockets.get(targetId) || []),
                    ...(userSockets.get(user.uid) || []),
                ]);

                for (const targetSocketId of targets) {
                    io.to(targetSocketId).emit('private_message', saved);
                }
            } catch (err) {
                console.error('private_message error:', err.message);
                socket.emit('private_message_error', { error: 'Failed to deliver message. Please try again.' });
            }
        });

        socket.on('disconnect', () => {
            const info = connectedUsers.get(socket.id);
            connectedUsers.delete(socket.id);

            const sockets = userSockets.get(user.uid);
            if (sockets) {
                sockets.delete(socket.id);
                if (sockets.size === 0) userSockets.delete(user.uid);
            }

            if (info && info.roomId) {
                broadcastRoomViewers(info.roomId);
            }
            broadcastPresence();
        });
    });
}

module.exports = { attachSocketHandlers, isAuthorizedForRoom };
