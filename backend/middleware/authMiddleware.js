'use strict';

const crypto = require('crypto');
const { sendError } = require('../utils/response');

function ensureCsrfToken(req) {
    if (!req.session) return '';
    if (!req.session.csrfToken) {
        req.session.csrfToken = crypto.randomBytes(32).toString('hex');
    }
    return req.session.csrfToken;
}

function rotateCsrfToken(req) {
    if (!req.session) return '';
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
    return req.session.csrfToken;
}

function requireCsrf(req, res, next) {
    const sessionToken = req.session ? String(req.session.csrfToken || '') : '';
    const provided = String(
        req.get('X-CSRF-Token') ||
        (req.body && req.body.csrf_token) ||
        ''
    );

    if (!sessionToken || !provided || sessionToken.length !== provided.length) {
        return sendError(
            res,
            'Invalid or missing CSRF security token. Please refresh the page and try again.',
            403
        );
    }

    const a = Buffer.from(sessionToken, 'utf8');
    const b = Buffer.from(provided, 'utf8');
    if (!crypto.timingSafeEqual(a, b)) {
        return sendError(
            res,
            'Invalid or missing CSRF security token. Please refresh the page and try again.',
            403
        );
    }

    return next();
}

function requireAuth(req, res, next) {
    if (!req.session || !req.session.user || !req.session.user.user_id) {
        return sendError(res, 'Authentication required. Please log in.', 401);
    }
    req.user = req.session.user;
    return next();
}

module.exports = {
    ensureCsrfToken,
    rotateCsrfToken,
    requireCsrf,
    requireAuth,
};
