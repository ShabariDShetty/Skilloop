'use strict';

const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { ensureCsrfToken, rotateCsrfToken } = require('../middleware/authMiddleware');
const { cleanText, isValidEmail } = require('../utils/validators');
const { sendSuccess, sendError } = require('../utils/response');
const { isClaudeConfigured } = require('../services/claudeService');
const { isYouTubeConfigured } = require('../services/youtubeService');

function getSessionStatus(req, res) {
    const csrfToken = ensureCsrfToken(req);
    const authenticated = Boolean(req.session && req.session.user && req.session.user.user_id);

    return sendSuccess(res, {
        authenticated,
        user: authenticated ? req.session.user : null,
        csrf_token: csrfToken,
        features: {
            claude_ai: isClaudeConfigured(),
            youtube: isYouTubeConfigured(),
        },
    });
}

function getRequestMeta(req) {
    const ip = cleanText(req.ip || req.headers['x-forwarded-for'] || '', 64);
    const userAgent = cleanText(req.headers['user-agent'] || '', 255);
    return { ip: ip || null, userAgent: userAgent || null };
}

async function recordAuthEvent(executor, { userId, email, eventType, sessionId, req }) {
    const { ip, userAgent } = getRequestMeta(req);
    await executor.execute(
        `INSERT INTO login_history (user_id, email, event_type, session_id, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [userId, email, eventType, sessionId || null, ip, userAgent]
    );
}

async function signup(req, res, next) {
    const conn = await pool.getConnection();
    let inTransaction = false;
    try {
        const fullName = cleanText(req.body.full_name, 100);
        const email = cleanText(req.body.email, 150).toLowerCase();
        const password = String(req.body.password || '');
        const confirmPassword =
            req.body.confirm_password !== undefined ? String(req.body.confirm_password) : password;

        if (!fullName || fullName.length < 2) {
            return sendError(res, 'Please enter your full name (at least 2 characters).', 422);
        }
        if (!email || !isValidEmail(email)) {
            return sendError(res, 'Please enter a valid email address.', 422);
        }
        if (password.length < 8 || password.length > 128) {
            return sendError(res, 'Password must be between 8 and 128 characters.', 422);
        }
        if (password !== confirmPassword) {
            return sendError(res, 'Passwords do not match.', 422);
        }

        await conn.beginTransaction();
        inTransaction = true;

        const [existing] = await conn.execute(
            'SELECT user_id FROM users WHERE email = ? LIMIT 1',
            [email]
        );
        if (existing.length) {
            await conn.rollback();
            inTransaction = false;
            return sendError(res, 'An account with this email already exists.', 409);
        }

        const passwordHash = await bcrypt.hash(password, 10);
        const [result] = await conn.execute(
            'INSERT INTO users (full_name, email, password, last_login_at, login_count) VALUES (?, ?, ?, NOW(), 1)',
            [fullName, email, passwordHash]
        );

        await conn.commit();
        inTransaction = false;

        const user = {
            user_id: result.insertId,
            full_name: fullName,
            email,
        };

        await new Promise((resolve, reject) => {
            req.session.regenerate((err) => (err ? reject(err) : resolve()));
        });

        req.session.user = user;
        const csrfToken = rotateCsrfToken(req);

        await new Promise((resolve, reject) => {
            req.session.save((err) => (err ? reject(err) : resolve()));
        });

        await recordAuthEvent(pool, {
            userId: user.user_id,
            email,
            eventType: 'SIGNUP',
            sessionId: req.sessionID,
            req,
        }).catch(() => {});

        return sendSuccess(
            res,
            {
                message: 'Account created successfully.',
                user,
                csrf_token: csrfToken,
            },
            201
        );
    } catch (err) {
        if (inTransaction) {
            await conn.rollback().catch(() => {});
        }
        if (err && err.code === 'ER_DUP_ENTRY') {
            return sendError(res, 'An account with this email already exists.', 409);
        }
        return next(err);
    } finally {
        conn.release();
    }
}

async function login(req, res, next) {
    try {
        const email = cleanText(req.body.email, 150).toLowerCase();
        const password = String(req.body.password || '');

        if (!email || !isValidEmail(email)) {
            return sendError(res, 'Please enter a valid email address.', 422);
        }
        if (!password) {
            return sendError(res, 'Please enter your password.', 422);
        }

        const [rows] = await pool.execute(
            'SELECT user_id, full_name, email, password FROM users WHERE email = ? LIMIT 1',
            [email]
        );

        if (!rows.length) {
            return sendError(res, 'Invalid email or password.', 401);
        }

        const userRow = rows[0];
        // Support PHP $2y$ hashes transparently alongside $2b$/$2a$
        const normalizedHash = String(userRow.password || '').replace(/^\$2y\$/, '$2a$');
        const matches = await bcrypt.compare(password, normalizedHash);

        if (!matches) {
            return sendError(res, 'Invalid email or password.', 401);
        }

        const user = {
            user_id: userRow.user_id,
            full_name: userRow.full_name,
            email: userRow.email,
        };

        await new Promise((resolve, reject) => {
            req.session.regenerate((err) => (err ? reject(err) : resolve()));
        });

        req.session.user = user;
        const csrfToken = rotateCsrfToken(req);

        await new Promise((resolve, reject) => {
            req.session.save((err) => (err ? reject(err) : resolve()));
        });

        await pool.execute(
            'UPDATE users SET last_login_at = NOW(), login_count = COALESCE(login_count, 0) + 1 WHERE user_id = ?',
            [user.user_id]
        );
        await recordAuthEvent(pool, {
            userId: user.user_id,
            email: user.email,
            eventType: 'LOGIN',
            sessionId: req.sessionID,
            req,
        }).catch(() => {});

        return sendSuccess(res, {
            message: 'Login successful.',
            user,
            csrf_token: csrfToken,
        });
    } catch (err) {
        return next(err);
    }
}

async function logout(req, res, next) {
    const activeUser = req.session && req.session.user;
    const sid = req.sessionID;
    if (activeUser && activeUser.user_id) {
        await recordAuthEvent(pool, {
            userId: activeUser.user_id,
            email: activeUser.email || '',
            eventType: 'LOGOUT',
            sessionId: sid,
            req,
        }).catch(() => {});
    }
    req.session.destroy((err) => {
        if (err) return next(err);
        res.clearCookie('SKILLLOOP_SESSID');
        return sendSuccess(res, { message: 'Logged out successfully.' });
    });
}

module.exports = {
    getSessionStatus,
    signup,
    login,
    logout,
};
