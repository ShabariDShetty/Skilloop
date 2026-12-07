'use strict';

const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const session = require('express-session');

const { pool, testDbConnection } = require('./config/db');
const MySQLSessionStore = require('./config/sessionStore');
const { initDatabase, ensureTrackingSchema } = require('./scripts/init-db');
const { notFoundHandler, errorHandler } = require('./middleware/errorMiddleware');

const authRoutes = require('./routes/authRoutes');
const profileRoutes = require('./routes/profileRoutes');
const dashboardRoutes = require('./routes/dashboardRoutes');
const resumeRoutes = require('./routes/resumeRoutes');
const sectionRoutes = require('./routes/sectionRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const aiRoutes = require('./routes/aiRoutes');

const app = express();
const PORT = Number(process.env.PORT || 5000);
const isProduction = process.env.NODE_ENV === 'production';

if (isProduction) {
    app.set('trust proxy', 1);
}

// Security headers
app.use(
    helmet({
        crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
);

// Build allowed CORS origins from FRONTEND_URL plus safe local dev defaults
function buildAllowedOrigins() {
    const defaults = isProduction
        ? []
        : [
              'http://localhost:3000',
              'http://127.0.0.1:3000',
              'http://localhost:5500',
              'http://127.0.0.1:5500',
              'http://localhost:8080',
          ];

    const configured = String(process.env.FRONTEND_URL || '')
        .split(',')
        .map((s) => s.trim().replace(/\/+$/, ''))
        .filter(Boolean);

    return new Set([...defaults, ...configured]);
}

const allowedOrigins = buildAllowedOrigins();

app.use(
    cors({
        origin: (origin, callback) => {
            // Allow non-browser tools (curl/Postman) with no Origin header
            if (!origin) return callback(null, true);
            const cleanOrigin = origin.replace(/\/+$/, '');
            if (allowedOrigins.has(cleanOrigin)) {
                return callback(null, true);
            }
            if (!isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(cleanOrigin)) {
                return callback(null, true);
            }
            const err = new Error(`CORS blocked for origin: ${origin}`);
            err.statusCode = 403;
            return callback(err);
        },
        credentials: true,
        methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
    })
);

app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

// Session configuration
const sessionSecret = process.env.SESSION_SECRET || 'skill-loop-dev-session-secret-change-me';
if (isProduction && sessionSecret === 'skill-loop-dev-session-secret-change-me') {
    console.warn('WARNING: Set a strong SESSION_SECRET environment variable in production!');
}

const sessionStore = new MySQLSessionStore(pool);

app.use(
    session({
        name: 'SKILLLOOP_SESSID',
        secret: sessionSecret,
        store: sessionStore,
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            secure: isProduction,
            sameSite: isProduction ? 'none' : 'lax',
            maxAge: 24 * 60 * 60 * 1000, // 24 hours
        },
    })
);

// Health check endpoint (verifies MySQL connection)
app.get('/api/health', async (_req, res) => {
    try {
        await testDbConnection();
        return res.json({
            success: true,
            service: 'skill-loop-backend',
            database: 'connected',
            timestamp: new Date().toISOString(),
        });
    } catch (err) {
        return res.status(500).json({
            success: false,
            service: 'skill-loop-backend',
            database: 'disconnected',
            error: 'Unable to connect to MySQL database.',
        });
    }
});

// Mount REST API routes
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/resumes', resumeRoutes);
app.use('/api', sectionRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api', aiRoutes);

// Error handling
app.use('/api', notFoundHandler);
app.use(errorHandler);

if (require.main === module) {
    (async () => {
        if (String(process.env.AUTO_INIT_DB || '').toLowerCase() === 'true') {
            try {
                await initDatabase();
            } catch (err) {
                console.error('Auto DB init failed:', err.message);
            }
        }

        app.listen(PORT, async () => {
            console.log(`Skill Loop Express API listening on port ${PORT}`);
            try {
                await testDbConnection();
                await ensureTrackingSchema(pool);
                console.log('MySQL database connection verified (skill_loop_db).');
            } catch (err) {
                console.error('MySQL connection check failed at startup:', err.message);
            }
        });
    })();
}

module.exports = app;
