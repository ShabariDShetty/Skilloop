'use strict';

const { pool } = require('../config/db');
const { sendSuccess, sendError } = require('../utils/response');

async function getDashboard(req, res, next) {
    try {
        const userId = req.user.user_id;

        const [userRows] = await pool.execute(
            'SELECT user_id, full_name, email, last_login_at, login_count, created_at FROM users WHERE user_id = ? LIMIT 1',
            [userId]
        );
        if (!userRows.length) {
            return sendError(res, 'User record not found.', 404);
        }

        const [countsRows] = await pool.execute(
            `SELECT
                (SELECT COUNT(*) FROM resumes WHERE user_id = ?) AS total_resumes,
                (SELECT COUNT(*) FROM skills WHERE user_id = ?) AS total_skills,
                (SELECT COUNT(*) FROM ai_recommendations WHERE user_id = ?) AS total_recommendations,
                (SELECT COUNT(*) FROM uploaded_resumes WHERE user_id = ?) AS total_uploads`,
            [userId, userId, userId, userId]
        );

        const [recentResumes] = await pool.execute(
            `SELECT r.resume_id, r.resume_title, r.target_role, r.created_at, r.updated_at,
                    (SELECT COUNT(*) FROM resume_skills rs WHERE rs.resume_id = r.resume_id) AS skill_count,
                    (SELECT COUNT(*) FROM projects p WHERE p.resume_id = r.resume_id) AS project_count,
                    (SELECT COUNT(*) FROM education e WHERE e.resume_id = r.resume_id) AS education_count
             FROM resumes r
             WHERE r.user_id = ?
             ORDER BY r.updated_at DESC
             LIMIT 6`,
            [userId]
        );

        const [savedSkills] = await pool.execute(
            'SELECT skill_id, skill_name, category, proficiency FROM skills WHERE user_id = ? ORDER BY skill_id DESC LIMIT 12',
            [userId]
        );

        const [recentRecommendations] = await pool.execute(
            `SELECT recommendation_id, target_role, recommended_skills, improvement_suggestions, created_at
             FROM ai_recommendations
             WHERE user_id = ?
             ORDER BY created_at DESC
             LIMIT 3`,
            [userId]
        );

        const counts = countsRows[0] || {};

        return sendSuccess(res, {
            user: userRows[0],
            stats: {
                total_resumes: Number(counts.total_resumes || 0),
                total_skills: Number(counts.total_skills || 0),
                total_recommendations: Number(counts.total_recommendations || 0),
                total_uploads: Number(counts.total_uploads || 0),
            },
            recent_resumes: recentResumes,
            saved_skills: savedSkills,
            recent_recommendations: recentRecommendations,
        });
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    getDashboard,
};
