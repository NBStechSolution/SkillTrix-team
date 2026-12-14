const { getAuth } = require('../config/firebase');

function sanitizeFirebaseAuthCode(error) {
    const raw = String(error?.code || error?.errorInfo?.code || '').trim();
    if (/^[a-z0-9-]+\/[a-z0-9-]+$/i.test(raw)) return raw;
    return null;
}

/**
 * Distinguishes upstream Firebase connectivity failures and expired sessions from invalid/rejected tokens.
 */
function classifyTokenVerificationError(error) {
    const rawCode = sanitizeFirebaseAuthCode(error);
    const msg = String(error?.message || error?.errorInfo?.message || '');

    const isConnectivityFailure =
        /ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNREFUSED|ECONNRESET|www\.googleapis\.com|fetch failed|Failed to fetch public keys|network/i.test(msg) ||
        rawCode === 'app/network-error' ||
        rawCode === 'auth/network-request-failed';

    if (isConnectivityFailure) {
        return {
            status: 503,
            error: 'Service Unavailable',
            code: 'auth/network-request-failed',
            message: 'Authentication server cannot reach Firebase verification services. Check server internet connectivity or firewall.',
        };
    }

    if (rawCode === 'auth/id-token-expired') {
        return {
            status: 401,
            error: 'Session Expired',
            code: 'auth/id-token-expired',
            message: 'Your authentication session token expired. Retrying or please sign in again.',
        };
    }

    if (rawCode === 'auth/id-token-revoked' || rawCode === 'auth/user-disabled') {
        return {
            status: 401,
            error: 'Session Invalid',
            code: rawCode,
            message: 'Your authentication session is no longer valid. Please sign in again.',
        };
    }

    if (/incorrect "aud"|incorrect "iss"|project ID/i.test(msg) || rawCode === 'auth/argument-error') {
        return {
            status: 403,
            error: 'Forbidden',
            code: 'auth/invalid-token-project',
            message: 'Token verification failed due to project configuration or malformed token.',
        };
    }

    return {
        status: 403,
        error: 'Forbidden',
        code: rawCode || 'auth/invalid-id-token',
        message: 'Invalid or rejected authentication token.',
    };
}

/**
 * Creates middleware to verify Firebase ID Tokens from the Authorization header.
 */
function createVerifyToken(authGetter = getAuth) {
    return async (req, res, next) => {
        try {
            const authHeader = req.headers.authorization;
            if (!authHeader || !authHeader.startsWith('Bearer ')) {
                return res.status(401).json({
                    error: 'Unauthorized',
                    code: 'auth/missing-token',
                    message: 'Authorization Bearer token is required.',
                });
            }

            const idToken = authHeader.slice(7).trim();
            if (!idToken) {
                return res.status(401).json({
                    error: 'Unauthorized',
                    code: 'auth/empty-token',
                    message: 'Empty Bearer token.',
                });
            }

            const authInstance = authGetter();
            if (!authInstance) {
                return res.status(503).json({
                    error: 'Service Unavailable',
                    code: 'auth/service-uninitialized',
                    message: 'Authentication service is not initialized.',
                });
            }

            const decodedToken = await authInstance.verifyIdToken(idToken);
            req.user = decodedToken;
            return next();
        } catch (error) {
            const classified = classifyTokenVerificationError(error);
            console.error(`Error verifying auth token [${classified.code}]: ${error.message}`);
            return res.status(classified.status).json({
                error: classified.error,
                code: classified.code,
                message: classified.message,
            });
        }
    };
}

/**
 * Attaches req.user when a valid Bearer token is present; leaves req.user null for anonymous visitors.
 * Rejects malformed or invalid Bearer tokens when provided.
 */
function createOptionalVerifyToken(authGetter = getAuth) {
    return async (req, res, next) => {
        const authHeader = req.headers.authorization;
        if (!authHeader) {
            req.user = null;
            return next();
        }
        if (!authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                error: 'Unauthorized',
                code: 'auth/malformed-header',
                message: 'Malformed Authorization header.',
            });
        }

        const idToken = authHeader.slice(7).trim();
        if (!idToken) {
            return res.status(401).json({
                error: 'Unauthorized',
                code: 'auth/empty-token',
                message: 'Empty Bearer token.',
            });
        }

        const authInstance = authGetter();
        if (!authInstance) {
            req.user = null;
            return next();
        }

        try {
            req.user = await authInstance.verifyIdToken(idToken);
            return next();
        } catch (error) {
            const classified = classifyTokenVerificationError(error);
            return res.status(classified.status).json({
                error: classified.error,
                code: classified.code,
                message: classified.message,
            });
        }
    };
}

const verifyToken = createVerifyToken();
const optionalVerifyToken = createOptionalVerifyToken();

module.exports = {
    verifyToken,
    createVerifyToken,
    optionalVerifyToken,
    createOptionalVerifyToken,
    classifyTokenVerificationError,
};
