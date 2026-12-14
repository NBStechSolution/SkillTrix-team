const path = require('path');
if (process.env.NODE_ENV !== 'test') {
    require('dotenv').config({ path: path.join(__dirname, '.env') });
}

const express = require('express');
const cors = require('cors');
const http = require('http');
const fs = require('fs');
const { Server } = require('socket.io');
const { attachSocketHandlers } = require('./services/socketHandler');
const { buildCorsConfig } = require('./config/cors');
const { securityHeaders, createRateLimiter } = require('./middleware/securityMiddleware');

function createServerApp(env = process.env) {
    const app = express();
    const server = http.createServer(app);
    app.set('trust proxy', 1);

    const { corsOptions } = buildCorsConfig(env);

    const io = new Server(server, { cors: corsOptions });
    attachSocketHandlers(io);

    app.use(securityHeaders);
    app.use(cors(corsOptions));
    app.options('*', cors(corsOptions));
    app.use(express.json({
        limit: '2mb',
        verify: (req, res, buf) => {
            req.rawBody = buf;
        },
    }));
    app.use(express.urlencoded({ extended: true }));

    // Ensure runtime directories exist
    const uploadsDir = path.join(__dirname, '../uploads');
    const certsDir = path.join(__dirname, '../certificates/generated');
    fs.mkdirSync(uploadsDir, { recursive: true });
    fs.mkdirSync(certsDir, { recursive: true });

    // Static assets & generated PDFs
    app.use('/uploads', express.static(uploadsDir));
    app.use('/certificates', express.static(certsDir));

    // Serve Frontend and Admin Panel cleanly for unified local & single-host runs
    const platformRoot = path.join(__dirname, '..');
    app.use('/frontend', express.static(path.join(platformRoot, 'frontend')));
    app.use('/admin-panel', express.static(path.join(platformRoot, 'admin-panel')));
    app.get('/', (req, res) => {
        res.redirect('/frontend/public/index.html');
    });

    const authLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 120, keyPrefix: 'auth' });
    const publicFormLimiter = createRateLimiter({ windowMs: 15 * 60 * 1000, max: 40, keyPrefix: 'public_form' });
    const aiLimiter = createRateLimiter({ windowMs: 60 * 1000, max: 20, keyPrefix: 'ai' });

    // API Routes
    app.use('/api/auth', authLimiter, require('./routes/authRoutes'));
    app.use('/api/courses', require('./routes/courseRoutes'));
    app.use('/api/assignments', require('./routes/assignmentRoutes'));
    app.use('/api/quizzes', require('./routes/quizRoutes'));
    app.use('/api/certificates', require('./routes/certificateRoutes'));
    app.use('/api/payments', require('./routes/paymentRoutes'));
    app.use('/api/students', require('./routes/studentRoutes'));
    app.use('/api/reviews', require('./routes/reviewRoutes'));
    app.use('/api/admin', require('./routes/adminRoutes'));
    app.use('/api/messages', require('./routes/messageRoutes'));
    app.use('/api/contact', publicFormLimiter);
    app.use('/api/newsletter', publicFormLimiter);
    app.use('/api/ai', aiLimiter);
    app.use('/api', require('./routes/publicRoutes'));

    app.get('/api/health', (req, res) => {
        res.status(200).json({ status: 'ok', message: 'SkillTrix API is running seamlessly.' });
    });

    app.use('/api/*', (req, res) => {
        res.status(404).json({ error: 'API endpoint not found' });
    });

    app.use((req, res) => {
        const acceptsHtml = req.method === 'GET' && req.accepts(['html', 'json']) === 'html';
        const notFoundPage = path.join(platformRoot, 'frontend/public/404.html');
        if (acceptsHtml && fs.existsSync(notFoundPage)) {
            return res.status(404).sendFile(notFoundPage);
        }
        return res.status(404).json({ error: 'Not found' });
    });

    app.use((err, req, res, next) => {
        const status = err.status || 500;
        if (status >= 500) {
            console.error(err.stack || err.message);
        }
        const isProd = (env.NODE_ENV || 'development').toLowerCase() === 'production';
        const wantsHtml = !req.path.startsWith('/api') && req.method === 'GET' && req.accepts(['html', 'json']) === 'html';
        const errorPage = path.join(platformRoot, 'frontend/public/500.html');
        if (wantsHtml && status >= 500 && fs.existsSync(errorPage)) {
            return res.status(status).sendFile(errorPage);
        }
        res.status(status).json({
            error: status === 403 ? 'Forbidden' : (status === 400 ? 'Bad Request' : 'Internal Server Error'),
            message: (isProd && status >= 500) ? 'An unexpected error occurred' : (err.message || 'An unexpected error occurred'),
        });
    });

    return { app, server, io };
}

const PORT = process.env.PORT || 5000;

if (require.main === module || process.argv[1]?.endsWith('edtech-platform/server.js')) {
    const { server } = createServerApp();
    server.listen(PORT, () => {
        console.log(`SkillTrix API & WebSockets running on http://localhost:${PORT}`);
    });
}

module.exports = { createServerApp };
