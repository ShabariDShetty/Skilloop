'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const authController = require('../controllers/authController');
const { requireCsrf } = require('../middleware/authMiddleware');

const router = express.Router();

const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'Too many authentication attempts. Please try again shortly.' },
});

router.get('/session', authController.getSessionStatus);
router.post('/signup', authLimiter, requireCsrf, authController.signup);
router.post('/login', authLimiter, requireCsrf, authController.login);
router.post('/logout', requireCsrf, authController.logout);

module.exports = router;
