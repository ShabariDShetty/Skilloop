'use strict';

const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { cleanText, isValidEmail, validateOptionalUrl } = require('../utils/validators');
const { sendSuccess, sendError } = require('../utils/response');

async function getProfile(req, res, next) {
    try {
        const userId = req.user.user_id;

        const [userRows] = await pool.execute(
            `SELECT user_id, full_name, email, phone, location, linkedin_url, portfolio_url, last_login_at, login_count, created_at
             FROM users WHERE user_id = ? LIMIT 1`,
            [userId]
        );

        if (!userRows.length) {
            return sendError(res, 'User account not found.', 404);
        }

        const [statsRows] = await pool.execute(
            `SELECT
                (SELECT COUNT(*) FROM resumes WHERE user_id = ?) AS resume_count,
                (SELECT COUNT(*) FROM skills WHERE user_id = ?) AS skill_count,
                (SELECT COUNT(*) FROM ai_recommendations WHERE user_id = ?) AS recommendation_count`,
            [userId, userId, userId]
        );

        const [skills] = await pool.execute(
            'SELECT skill_id, skill_name, category, proficiency FROM skills WHERE user_id = ? ORDER BY skill_name ASC',
            [userId]
        );

        const stats = statsRows[0] || { resume_count: 0, skill_count: 0, recommendation_count: 0 };

        return sendSuccess(res, {
            profile: userRows[0],
            stats: {
                resume_count: Number(stats.resume_count || 0),
                skill_count: Number(stats.skill_count || 0),
                recommendation_count: Number(stats.recommendation_count || 0),
            },
            skills,
        });
    } catch (err) {
        return next(err);
    }
}

async function updateProfile(req, res, next) {
    try {
        const userId = req.user.user_id;
        const fullName = cleanText(req.body.full_name, 100);
        const email = cleanText(req.body.email, 150).toLowerCase();
        const phone = cleanText(req.body.phone, 30);
        const location = cleanText(req.body.location, 120);
        const linkedin = validateOptionalUrl(req.body.linkedin_url, 255);
        const portfolio = validateOptionalUrl(req.body.portfolio_url, 255);

        if (!fullName || fullName.length < 2) {
            return sendError(res, 'Full name must be at least 2 characters.', 422);
        }
        if (!email || !isValidEmail(email)) {
            return sendError(res, 'Please enter a valid email address.', 422);
        }
        if (linkedin === null) {
            return sendError(res, 'Please enter a valid LinkedIn URL.', 422);
        }
        if (portfolio === null) {
            return sendError(res, 'Please enter a valid Portfolio URL.', 422);
        }

        const [emailRows] = await pool.execute(
            'SELECT user_id FROM users WHERE email = ? AND user_id <> ? LIMIT 1',
            [email, userId]
        );
        if (emailRows.length) {
            return sendError(res, 'That email address is already registered to another account.', 409);
        }

        const currentPassword = String(req.body.current_password || '');
        const newPassword = String(req.body.new_password || '');
        let updatePasswordHash = null;

        if (newPassword || currentPassword) {
            if (!currentPassword || !newPassword) {
                return sendError(
                    res,
                    'Both current password and new password are required to change your password.',
                    422
                );
            }
            if (newPassword.length < 8 || newPassword.length > 128) {
                return sendError(res, 'New password must be between 8 and 128 characters.', 422);
            }

            const [pwRows] = await pool.execute(
                'SELECT password FROM users WHERE user_id = ? LIMIT 1',
                [userId]
            );
            if (!pwRows.length) {
                return sendError(res, 'User account not found.', 404);
            }
            const normalizedHash = String(pwRows[0].password || '').replace(/^\$2y\$/, '$2a$');
            const ok = await bcrypt.compare(currentPassword, normalizedHash);
            if (!ok) {
                return sendError(res, 'Current password is incorrect.', 403);
            }

            updatePasswordHash = await bcrypt.hash(newPassword, 10);
        }

        if (updatePasswordHash) {
            await pool.execute(
                `UPDATE users
                 SET full_name = ?, email = ?, phone = ?, location = ?, linkedin_url = ?, portfolio_url = ?, password = ?
                 WHERE user_id = ?`,
                [
                    fullName,
                    email,
                    phone || null,
                    location || null,
                    linkedin || null,
                    portfolio || null,
                    updatePasswordHash,
                    userId,
                ]
            );
        } else {
            await pool.execute(
                `UPDATE users
                 SET full_name = ?, email = ?, phone = ?, location = ?, linkedin_url = ?, portfolio_url = ?
                 WHERE user_id = ?`,
                [
                    fullName,
                    email,
                    phone || null,
                    location || null,
                    linkedin || null,
                    portfolio || null,
                    userId,
                ]
            );
        }

        req.session.user = {
            user_id: userId,
            full_name: fullName,
            email,
        };

        return sendSuccess(res, {
            message: 'Profile updated successfully.',
            profile: {
                user_id: userId,
                full_name: fullName,
                email,
                phone,
                location,
                linkedin_url: linkedin,
                portfolio_url: portfolio,
            },
        });
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    getProfile,
    updateProfile,
};
