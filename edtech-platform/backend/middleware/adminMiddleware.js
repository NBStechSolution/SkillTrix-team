const { getDb } = require('../config/firebase');

/**
 * Resolves whether a decoded user holds admin/superadmin privileges.
 */
async function hasAdminPrivileges(user, dbGetter = getDb) {
    if (!user || !user.uid) return { isAdmin: false, status: 401, message: 'Authenticated user context missing.' };

    if (user.role === 'admin' || user.role === 'superadmin' || user.admin === true) {
        return { isAdmin: true, role: user.role || 'admin' };
    }

    const db = dbGetter();
    if (!db) {
        return { isAdmin: false, status: 503, message: 'Database is not initialized.' };
    }

    let userDoc = await db.collection('students').doc(user.uid).get();
    if (!userDoc.exists) {
        userDoc = await db.collection('users').doc(user.uid).get();
    }

    if (!userDoc.exists) {
        return { isAdmin: false, status: 404, message: 'User profile not found.' };
    }

    const userData = userDoc.data() || {};
    if (userData.role !== 'admin' && userData.role !== 'superadmin') {
        return { isAdmin: false, status: 403, message: 'Admin privileges required.' };
    }

    return { isAdmin: true, role: userData.role };
}

/**
 * Creates middleware checking if the authenticated user holds admin privileges.
 */
function createVerifyAdmin(dbGetter = getDb) {
    return async (req, res, next) => {
        try {
            const result = await hasAdminPrivileges(req.user, dbGetter);
            if (!result.isAdmin) {
                const errLabel = result.status === 401 ? 'Unauthorized'
                    : (result.status === 404 ? 'Not Found'
                        : (result.status === 503 ? 'Service Unavailable' : 'Forbidden'));
                return res.status(result.status).json({ error: errLabel, message: result.message });
            }
            req.userRole = result.role;
            return next();
        } catch (error) {
            console.error('Admin verification error:', error.message);
            return res.status(500).json({ error: 'Internal Error', message: 'Failed to verify admin status.' });
        }
    };
}

const verifyAdmin = createVerifyAdmin();

module.exports = { verifyAdmin, createVerifyAdmin, hasAdminPrivileges };
