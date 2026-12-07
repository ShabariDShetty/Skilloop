'use strict';

const { pool } = require('../config/db');
const {
    assertResumeOwnership,
    extractResumePayload,
    syncResumeEducation,
    syncResumeSkills,
    syncResumeProjects,
    syncResumeExperience,
    fetchCompleteResume,
} = require('../services/resumeService');
const { sendSuccess, sendError } = require('../utils/response');

async function listResumes(req, res, next) {
    try {
        const userId = req.user.user_id;
        const [resumes] = await pool.execute(
            `SELECT r.resume_id, r.resume_title, r.full_name, r.target_role, r.created_at, r.updated_at,
                    (SELECT COUNT(*) FROM resume_skills rs WHERE rs.resume_id = r.resume_id) AS skill_count,
                    (SELECT COUNT(*) FROM projects p WHERE p.resume_id = r.resume_id) AS project_count,
                    (SELECT COUNT(*) FROM education e WHERE e.resume_id = r.resume_id) AS education_count,
                    (SELECT COUNT(*) FROM experience ex WHERE ex.resume_id = r.resume_id) AS experience_count
             FROM resumes r
             WHERE r.user_id = ?
             ORDER BY r.updated_at DESC`,
            [userId]
        );

        return sendSuccess(res, { resumes });
    } catch (err) {
        return next(err);
    }
}

async function getResume(req, res, next) {
    try {
        const resumeId = req.params.id || req.query.resume_id || req.query.id;
        const resume = await fetchCompleteResume(pool, resumeId, req.user.user_id);
        return sendSuccess(res, { resume });
    } catch (err) {
        return next(err);
    }
}

async function createResume(req, res, next) {
    const conn = await pool.getConnection();
    try {
        const userId = req.user.user_id;
        const core = extractResumePayload(req.body || {});
        const education = Array.isArray(req.body.education) ? req.body.education : [];
        const skills = Array.isArray(req.body.skills) ? req.body.skills : [];
        const projects = Array.isArray(req.body.projects) ? req.body.projects : [];
        const experience = Array.isArray(req.body.experience) ? req.body.experience : [];

        await conn.beginTransaction();

        const [existing] = await conn.execute(
            'SELECT resume_id FROM resumes WHERE user_id = ? LIMIT 1',
            [userId]
        );
        if (existing.length) {
            await conn.rollback();
            return sendError(
                res,
                'Only one resume is allowed per account. Please edit or delete your existing resume.',
                409
            );
        }

        const [result] = await conn.execute(
            `INSERT INTO resumes (
                user_id, resume_title, full_name, email, phone, location,
                linkedin_url, portfolio_url, target_role, career_objective, professional_summary
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                userId,
                core.resume_title,
                core.full_name,
                core.email,
                core.phone,
                core.location,
                core.linkedin_url,
                core.portfolio_url,
                core.target_role,
                core.career_objective,
                core.professional_summary,
            ]
        );

        const resumeId = result.insertId;

        await syncResumeEducation(conn, resumeId, education);
        await syncResumeSkills(conn, userId, resumeId, skills);
        await syncResumeProjects(conn, resumeId, projects);
        await syncResumeExperience(conn, resumeId, experience);

        await conn.commit();

        return sendSuccess(
            res,
            {
                message: 'Resume saved successfully.',
                resume_id: resumeId,
            },
            201
        );
    } catch (err) {
        await conn.rollback().catch(() => {});
        if (err && err.code === 'ER_DUP_ENTRY') {
            return sendError(
                res,
                'Only one resume is allowed per account. Please edit or delete your existing resume.',
                409
            );
        }
        return next(err);
    } finally {
        conn.release();
    }
}

async function updateResume(req, res, next) {
    const conn = await pool.getConnection();
    try {
        const userId = req.user.user_id;
        const resumeId = Number(req.params.id || req.body.resume_id || 0);

        await assertResumeOwnership(conn, resumeId, userId);
        const core = extractResumePayload(req.body || {});

        await conn.beginTransaction();

        await conn.execute(
            `UPDATE resumes
             SET resume_title = ?, full_name = ?, email = ?, phone = ?, location = ?,
                 linkedin_url = ?, portfolio_url = ?, target_role = ?,
                 career_objective = ?, professional_summary = ?
             WHERE resume_id = ? AND user_id = ?`,
            [
                core.resume_title,
                core.full_name,
                core.email,
                core.phone,
                core.location,
                core.linkedin_url,
                core.portfolio_url,
                core.target_role,
                core.career_objective,
                core.professional_summary,
                resumeId,
                userId,
            ]
        );

        if (Array.isArray(req.body.education)) {
            await syncResumeEducation(conn, resumeId, req.body.education);
        }
        if (Array.isArray(req.body.skills)) {
            await syncResumeSkills(conn, userId, resumeId, req.body.skills);
        }
        if (Array.isArray(req.body.projects)) {
            await syncResumeProjects(conn, resumeId, req.body.projects);
        }
        if (Array.isArray(req.body.experience)) {
            await syncResumeExperience(conn, resumeId, req.body.experience);
        }

        await conn.commit();

        return sendSuccess(res, {
            message: 'Resume updated successfully.',
            resume_id: resumeId,
        });
    } catch (err) {
        await conn.rollback().catch(() => {});
        if (err && err.code === 'ER_DUP_ENTRY') {
            return sendError(
                res,
                'Only one resume is allowed per account. Please edit or delete your existing resume.',
                409
            );
        }
        return next(err);
    } finally {
        conn.release();
    }
}

async function deleteResume(req, res, next) {
    try {
        const userId = req.user.user_id;
        const resumeId = Number(req.params.id || (req.body && req.body.resume_id) || req.query.resume_id || 0);

        await assertResumeOwnership(pool, resumeId, userId);
        await pool.execute('DELETE FROM resumes WHERE resume_id = ? AND user_id = ?', [resumeId, userId]);

        return sendSuccess(res, { message: 'Resume deleted successfully.' });
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    listResumes,
    getResume,
    createResume,
    updateResume,
    deleteResume,
};
