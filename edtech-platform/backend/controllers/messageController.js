const { getDb, serverTimestamp } = require('../config/firebase');

const MESSAGES_COLLECTION = 'directMessages';

function buildThreadId(uidA, uidB) {
    return [String(uidA), String(uidB)].sort().join('_');
}

function toMs(val) {
    if (!val) return 0;
    if (typeof val.toMillis === 'function') return val.toMillis();
    if (typeof val === 'number') return val;
    const d = new Date(val).getTime();
    return Number.isNaN(d) ? 0 : d;
}

exports.saveDirectMessage = async ({ senderId, senderName, targetId, text }) => {
    const db = getDb();
    const threadId = buildThreadId(senderId, targetId);
    const createdAtMs = Date.now();
    const payload = {
        threadId,
        senderId,
        senderName: senderName || 'User',
        targetId,
        text: String(text || '').trim(),
        time: createdAtMs,
        timestamp: serverTimestamp(),
    };

    if (db) {
        const docRef = await db.collection(MESSAGES_COLLECTION).add(payload);
        return { id: docRef.id, ...payload };
    }
    return payload;
};

exports.getConversationHistory = async (req, res) => {
    try {
        const db = getDb();
        if (!db) return res.status(503).json({ error: 'Database not initialized' });

        const uid = req.user.uid;
        const { peerId } = req.params;
        const threadId = buildThreadId(uid, peerId);

        const snapshot = await db.collection(MESSAGES_COLLECTION)
            .where('threadId', '==', threadId)
            .get();

        const messages = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        messages.sort((a, b) => (a.time || toMs(a.timestamp)) - (b.time || toMs(b.timestamp)));

        return res.status(200).json({ data: messages });
    } catch (error) {
        console.error('getConversationHistory error:', error);
        return res.status(500).json({ error: 'Failed to load messages' });
    }
};

exports.sendMessageRest = async (req, res) => {
    try {
        const { peerId } = req.params;
        const text = String(req.body.text || '').trim();
        if (!text) return res.status(400).json({ error: 'Message text cannot be empty.' });

        const saved = await exports.saveDirectMessage({
            senderId: req.user.uid,
            senderName: req.user.name || req.user.email || 'User',
            targetId: peerId,
            text,
        });

        return res.status(201).json({ data: saved });
    } catch (error) {
        console.error('sendMessageRest error:', error);
        return res.status(500).json({ error: 'Failed to send message' });
    }
};
