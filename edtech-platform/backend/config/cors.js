const DEFAULT_DEV_ORIGINS = [
    'http://localhost:5051',
    'http://127.0.0.1:5051',
    'http://localhost:5000',
    'http://localhost:3000',
    'http://127.0.0.1:5000',
    'http://127.0.0.1:3000',
];

/**
 * Extracts normalized origin string (scheme + host + port) from a URL.
 */
function normalizeOrigin(value) {
    if (!value) return null;
    const trimmed = String(value).trim().replace(/\/+$/, '');
    if (!trimmed) return null;
    if (trimmed === '*') return '*';
    try {
        return new URL(trimmed).origin;
    } catch (_) {
        return null;
    }
}

/**
 * Builds strict Express & Socket.io CORS options from environment variables.
 */
function buildCorsConfig(env = process.env) {
    const nodeEnv = (env.NODE_ENV || 'development').toLowerCase();
    const isProduction = nodeEnv === 'production';

    const rawOrigins = env.CORS_ORIGINS
        ? env.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean)
        : [];

    if (rawOrigins.includes('*')) {
        throw new Error('CORS configuration error: wildcard "*" cannot be used with credentials enabled.');
    }

    const configuredOrigins = new Set();
    for (const item of rawOrigins) {
        const normalized = normalizeOrigin(item);
        if (!normalized) {
            throw new Error(`CORS configuration error: invalid origin "${item}" in CORS_ORIGINS.`);
        }
        configuredOrigins.add(normalized);
    }

    const frontendOrigin = normalizeOrigin(env.FRONTEND_URL);
    if (frontendOrigin && frontendOrigin !== '*') {
        configuredOrigins.add(frontendOrigin);
    }

    const platformUrl = env.RENDER_EXTERNAL_URL || env.RAILWAY_PUBLIC_DOMAIN || env.VERCEL_URL;
    if (platformUrl) {
        const normalizedPlatform = normalizeOrigin(platformUrl.startsWith('http') ? platformUrl : `https://${platformUrl}`);
        if (normalizedPlatform && normalizedPlatform !== '*') {
            configuredOrigins.add(normalizedPlatform);
        }
    }

    if (configuredOrigins.size === 0) {
        if (isProduction) {
            throw new Error('CORS configuration error: CORS_ORIGINS or FRONTEND_URL must be configured in production.');
        }
        DEFAULT_DEV_ORIGINS.forEach((o) => configuredOrigins.add(o));
    } else if (!isProduction) {
        // Keep local dev ports available alongside explicit dev/test origins unless disabled
        if (!env.CORS_ORIGINS) {
            DEFAULT_DEV_ORIGINS.forEach((o) => configuredOrigins.add(o));
        }
    }

    const allowedOrigins = Array.from(configuredOrigins);

    const corsOptions = {
        origin(origin, callback) {
            // Allow server-to-server, curl, mobile webviews, and same-origin requests without Origin header
            if (!origin) {
                return callback(null, true);
            }
            const normalizedIncoming = normalizeOrigin(origin);
            if (normalizedIncoming && configuredOrigins.has(normalizedIncoming)) {
                return callback(null, true);
            }
            const err = new Error(`Origin "${origin}" is not allowed by CORS policy.`);
            err.status = 403;
            return callback(err);
        },
        methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization'],
        credentials: true,
        optionsSuccessStatus: 204,
    };

    return { allowedOrigins, corsOptions };
}

module.exports = { DEFAULT_DEV_ORIGINS, normalizeOrigin, buildCorsConfig };
