/**
 * Zero-dependency HTTP security headers and sliding-window API rate limiting.
 */

function securityHeaders(req, res, next) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('X-XSS-Protection', '0');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    if (String(process.env.NODE_ENV || '').toLowerCase() === 'production') {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    return next();
}

function createRateLimiter({
    windowMs = 60 * 1000,
    max = 60,
    keyPrefix = 'global',
    forceEnable = false,
} = {}) {
    const hits = new Map();

    // Periodically prune expired buckets to bound memory usage
    const timer = setInterval(() => {
        const now = Date.now();
        for (const [k, entry] of hits.entries()) {
            if (entry.resetAt <= now) hits.delete(k);
        }
    }, Math.max(1000, windowMs));
    timer.unref?.();

    return (req, res, next) => {
        const isTestEnv = String(process.env.NODE_ENV || '').toLowerCase() === 'test';
        if ((isTestEnv && !forceEnable) || process.env.DISABLE_RATE_LIMIT === 'true') {
            return next();
        }

        const clientIp = req.ip || req.socket?.remoteAddress || 'unknown';
        const bucketKey = `${keyPrefix}:${clientIp}`;
        const now = Date.now();
        let entry = hits.get(bucketKey);

        if (!entry || entry.resetAt <= now) {
            entry = { count: 0, resetAt: now + windowMs };
        }
        entry.count += 1;
        hits.set(bucketKey, entry);

        const remaining = Math.max(0, max - entry.count);
        res.setHeader('X-RateLimit-Limit', String(max));
        res.setHeader('X-RateLimit-Remaining', String(remaining));

        if (entry.count > max) {
            const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
            res.setHeader('Retry-After', String(retryAfterSec));
            return res.status(429).json({
                error: 'Too Many Requests',
                message: 'Rate limit exceeded. Please try again shortly.',
                retryAfter: retryAfterSec,
            });
        }

        return next();
    };
}

module.exports = { securityHeaders, createRateLimiter };
