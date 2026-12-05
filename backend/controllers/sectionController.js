'use strict';

const { pool } = require('../config/db');
const { assertResumeOwnership } = require('../services/resumeService');
const { cleanText, parseOptionalYear } = require('../utils/validators');
const { sendSuccess, sendError } = require('../utils/response');

const ALLOWED_PROFICIENCIES = new Set(['Beginner', 'Intermediate', 'Advanced', 'Expert']);

// ============================================================================
// EDUCATION CRUD
// ============================================================================
async function listEducation(req, res, next) {
    try {
        const resumeId = req.query.resume_id;
        await assertResumeOwnership(pool, resumeId, req.user.user_id);

        const [education] = await pool.execute(
            `SELECT education_id, resume_id, institution, degree, field_of_study, start_year, graduation_year, grade
             FROM education WHERE resume_id = ? ORDER BY graduation_year DESC, education_id ASC`,
            [Number(resumeId)]
        );
        return sendSuccess(res, { education });
    } catch (err) {
        return next(err);
    }
}

async function createEducation(req, res, next) {
    try {
        const resumeId = Number(req.body.resume_id || 0);
        await assertResumeOwnership(pool, resumeId, req.user.user_id);

        const institution = cleanText(req.body.institution, 200);
        const degree = cleanText(req.body.degree, 150);
        const field = cleanText(req.body.field_of_study, 150);
        const startYear = parseOptionalYear(req.body.start_year);
        const gradYear = parseOptionalYear(req.body.graduation_year);
        const grade = cleanText(req.body.grade, 30);

        if (!institution || !degree || !field) {
            return sendError(res, 'Institution, degree, and field of study are required.', 422);
        }
        if (startYear === false || gradYear === false) {
            return sendError(res, 'Years must be valid 4-digit years (1950-2040).', 422);
        }

        const [result] = await pool.execute(
            `INSERT INTO education (resume_id, institution, degree, field_of_study, start_year, graduation_year, grade)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [resumeId, institution, degree, field, startYear, gradYear, grade || null]
        );

        return sendSuccess(res, { message: 'Education record added.', education_id: result.insertId }, 201);
    } catch (err) {
        return next(err);
    }
}

async function updateEducation(req, res, next) {
    try {
        const educationId = Number(req.params.id || req.body.education_id || 0);
        if (!Number.isInteger(educationId) || educationId <= 0) {
            return sendError(res, 'Invalid education ID.', 400);
        }

        const [own] = await pool.execute(
            `SELECT e.education_id FROM education e
             INNER JOIN resumes r ON e.resume_id = r.resume_id
             WHERE e.education_id = ? AND r.user_id = ? LIMIT 1`,
            [educationId, req.user.user_id]
        );
        if (!own.length) {
            return sendError(res, 'Education record not found or access denied.', 404);
        }

        const institution = cleanText(req.body.institution, 200);
        const degree = cleanText(req.body.degree, 150);
        const field = cleanText(req.body.field_of_study, 150);
        const startYear = parseOptionalYear(req.body.start_year);
        const gradYear = parseOptionalYear(req.body.graduation_year);
        const grade = cleanText(req.body.grade, 30);

        if (!institution || !degree || !field) {
            return sendError(res, 'Institution, degree, and field of study are required.', 422);
        }
        if (startYear === false || gradYear === false) {
            return sendError(res, 'Years must be valid 4-digit years (1950-2040).', 422);
        }

        await pool.execute(
            `UPDATE education
             SET institution = ?, degree = ?, field_of_study = ?, start_year = ?, graduation_year = ?, grade = ?
             WHERE education_id = ?`,
            [institution, degree, field, startYear, gradYear, grade || null, educationId]
        );

        return sendSuccess(res, { message: 'Education record updated.' });
    } catch (err) {
        return next(err);
    }
}

async function deleteEducation(req, res, next) {
    try {
        const educationId = Number(req.params.id || (req.body && req.body.education_id) || req.query.education_id || 0);
        if (!Number.isInteger(educationId) || educationId <= 0) {
            return sendError(res, 'Invalid education ID.', 400);
        }

        const [result] = await pool.execute(
            `DELETE e FROM education e
             INNER JOIN resumes r ON e.resume_id = r.resume_id
             WHERE e.education_id = ? AND r.user_id = ?`,
            [educationId, req.user.user_id]
        );
        if (result.affectedRows === 0) {
            return sendError(res, 'Education record not found or access denied.', 404);
        }

        return sendSuccess(res, { message: 'Education record deleted.' });
    } catch (err) {
        return next(err);
    }
}

// ============================================================================
// SKILLS CRUD
// ============================================================================
async function listSkills(req, res, next) {
    try {
        const userId = req.user.user_id;
        const resumeId = Number(req.query.resume_id || 0);

        let skills;
        if (resumeId > 0) {
            await assertResumeOwnership(pool, resumeId, userId);
            const [rows] = await pool.execute(
                `SELECT s.skill_id, s.skill_name, s.category, s.proficiency
                 FROM resume_skills rs
                 INNER JOIN skills s ON rs.skill_id = s.skill_id
                 WHERE rs.resume_id = ? AND s.user_id = ?
                 ORDER BY s.category ASC, s.skill_name ASC`,
                [resumeId, userId]
            );
            skills = rows;
        } else {
            const [rows] = await pool.execute(
                'SELECT skill_id, skill_name, category, proficiency FROM skills WHERE user_id = ? ORDER BY category ASC, skill_name ASC',
                [userId]
            );
            skills = rows;
        }

        return sendSuccess(res, { skills });
    } catch (err) {
        return next(err);
    }
}

async function createOrUpsertSkill(req, res, next) {
    try {
        const userId = req.user.user_id;
        const skillName = cleanText(req.body.skill_name, 100);
        const category = cleanText(req.body.category || 'Technical', 100) || 'Technical';
        let proficiency = cleanText(req.body.proficiency || 'Intermediate', 50) || 'Intermediate';
        const resumeId = Number(req.body.resume_id || 0);

        if (!skillName) {
            return sendError(res, 'Skill name is required.', 422);
        }
        if (!ALLOWED_PROFICIENCIES.has(proficiency)) {
            proficiency = 'Intermediate';
        }
        if (resumeId > 0) {
            await assertResumeOwnership(pool, resumeId, userId);
        }

        const [existing] = await pool.execute(
            'SELECT skill_id FROM skills WHERE user_id = ? AND LOWER(skill_name) = LOWER(?) LIMIT 1',
            [userId, skillName]
        );

        let skillId;
        let message;
        let status;

        if (existing.length) {
            skillId = existing[0].skill_id;
            await pool.execute(
                'UPDATE skills SET category = ?, proficiency = ? WHERE skill_id = ? AND user_id = ?',
                [category, proficiency, skillId, userId]
            );
            message = 'Skill already in your profile — updated category and proficiency.';
            status = 200;
        } else {
            const [ins] = await pool.execute(
                'INSERT INTO skills (user_id, skill_name, category, proficiency) VALUES (?, ?, ?, ?)',
                [userId, skillName, category, proficiency]
            );
            skillId = ins.insertId;
            message = 'Skill added to your profile.';
            status = 201;
        }

        if (resumeId > 0) {
            await pool.execute(
                'INSERT IGNORE INTO resume_skills (resume_id, skill_id) VALUES (?, ?)',
                [resumeId, skillId]
            );
        }

        return sendSuccess(
            res,
            {
                message,
                skill: {
                    skill_id: skillId,
                    skill_name: skillName,
                    category,
                    proficiency,
                },
            },
            status
        );
    } catch (err) {
        return next(err);
    }
}

async function updateSkill(req, res, next) {
    try {
        const userId = req.user.user_id;
        const skillId = Number(req.params.id || req.body.skill_id || 0);
        const skillName = cleanText(req.body.skill_name, 100);
        const category = cleanText(req.body.category || 'Technical', 100) || 'Technical';
        let proficiency = cleanText(req.body.proficiency || 'Intermediate', 50) || 'Intermediate';

        if (!Number.isInteger(skillId) || skillId <= 0) {
            return sendError(res, 'Invalid skill ID.', 400);
        }
        if (!skillName) {
            return sendError(res, 'Skill name is required.', 422);
        }
        if (!ALLOWED_PROFICIENCIES.has(proficiency)) {
            proficiency = 'Intermediate';
        }

        const [own] = await pool.execute(
            'SELECT skill_id FROM skills WHERE skill_id = ? AND user_id = ? LIMIT 1',
            [skillId, userId]
        );
        if (!own.length) {
            return sendError(res, 'Skill not found or access denied.', 404);
        }

        const [dup] = await pool.execute(
            'SELECT skill_id FROM skills WHERE user_id = ? AND LOWER(skill_name) = LOWER(?) AND skill_id <> ? LIMIT 1',
            [userId, skillName, skillId]
        );
        if (dup.length) {
            return sendError(res, 'You already have another skill with that name.', 409);
        }

        await pool.execute(
            'UPDATE skills SET skill_name = ?, category = ?, proficiency = ? WHERE skill_id = ? AND user_id = ?',
            [skillName, category, proficiency, skillId, userId]
        );

        return sendSuccess(res, { message: 'Skill updated successfully.' });
    } catch (err) {
        return next(err);
    }
}

async function deleteSkill(req, res, next) {
    try {
        const skillId = Number(req.params.id || (req.body && req.body.skill_id) || req.query.skill_id || 0);
        if (!Number.isInteger(skillId) || skillId <= 0) {
            return sendError(res, 'Invalid skill ID.', 400);
        }

        const [result] = await pool.execute(
            'DELETE FROM skills WHERE skill_id = ? AND user_id = ?',
            [skillId, req.user.user_id]
        );
        if (result.affectedRows === 0) {
            return sendError(res, 'Skill not found or access denied.', 404);
        }

        return sendSuccess(res, { message: 'Skill deleted successfully.' });
    } catch (err) {
        return next(err);
    }
}

// ============================================================================
// PROJECTS CRUD
// ============================================================================
async function listProjects(req, res, next) {
    try {
        const resumeId = req.query.resume_id;
        await assertResumeOwnership(pool, resumeId, req.user.user_id);

        const [projects] = await pool.execute(
            'SELECT project_id, resume_id, project_title, description, technologies FROM projects WHERE resume_id = ? ORDER BY project_id ASC',
            [Number(resumeId)]
        );
        return sendSuccess(res, { projects });
    } catch (err) {
        return next(err);
    }
}

async function createProject(req, res, next) {
    try {
        const resumeId = Number(req.body.resume_id || 0);
        await assertResumeOwnership(pool, resumeId, req.user.user_id);

        const title = cleanText(req.body.project_title, 200);
        const description = cleanText(req.body.description, 4000);
        const technologies = cleanText(req.body.technologies, 1000);

        if (!title || !description) {
            return sendError(res, 'Project title and description are required.', 422);
        }

        const [result] = await pool.execute(
            'INSERT INTO projects (resume_id, project_title, description, technologies) VALUES (?, ?, ?, ?)',
            [resumeId, title, description, technologies || null]
        );

        return sendSuccess(res, { message: 'Project added.', project_id: result.insertId }, 201);
    } catch (err) {
        return next(err);
    }
}

async function updateProject(req, res, next) {
    try {
        const projectId = Number(req.params.id || req.body.project_id || 0);
        if (!Number.isInteger(projectId) || projectId <= 0) {
            return sendError(res, 'Invalid project ID.', 400);
        }

        const [own] = await pool.execute(
            `SELECT p.project_id FROM projects p
             INNER JOIN resumes r ON p.resume_id = r.resume_id
             WHERE p.project_id = ? AND r.user_id = ? LIMIT 1`,
            [projectId, req.user.user_id]
        );
        if (!own.length) {
            return sendError(res, 'Project not found or access denied.', 404);
        }

        const title = cleanText(req.body.project_title, 200);
        const description = cleanText(req.body.description, 4000);
        const technologies = cleanText(req.body.technologies, 1000);

        if (!title || !description) {
            return sendError(res, 'Project title and description are required.', 422);
        }

        await pool.execute(
            'UPDATE projects SET project_title = ?, description = ?, technologies = ? WHERE project_id = ?',
            [title, description, technologies || null, projectId]
        );

        return sendSuccess(res, { message: 'Project updated.' });
    } catch (err) {
        return next(err);
    }
}

async function deleteProject(req, res, next) {
    try {
        const projectId = Number(req.params.id || (req.body && req.body.project_id) || req.query.project_id || 0);
        if (!Number.isInteger(projectId) || projectId <= 0) {
            return sendError(res, 'Invalid project ID.', 400);
        }

        const [result] = await pool.execute(
            `DELETE p FROM projects p
             INNER JOIN resumes r ON p.resume_id = r.resume_id
             WHERE p.project_id = ? AND r.user_id = ?`,
            [projectId, req.user.user_id]
        );
        if (result.affectedRows === 0) {
            return sendError(res, 'Project not found or access denied.', 404);
        }

        return sendSuccess(res, { message: 'Project deleted.' });
    } catch (err) {
        return next(err);
    }
}

// ============================================================================
// EXPERIENCE CRUD
// ============================================================================
async function listExperience(req, res, next) {
    try {
        const resumeId = req.query.resume_id;
        await assertResumeOwnership(pool, resumeId, req.user.user_id);

        const [experience] = await pool.execute(
            'SELECT experience_id, resume_id, company_name, job_title, duration, description FROM experience WHERE resume_id = ? ORDER BY experience_id ASC',
            [Number(resumeId)]
        );
        return sendSuccess(res, { experience });
    } catch (err) {
        return next(err);
    }
}

async function createExperience(req, res, next) {
    try {
        const resumeId = Number(req.body.resume_id || 0);
        await assertResumeOwnership(pool, resumeId, req.user.user_id);

        const company = cleanText(req.body.company_name, 200);
        const jobTitle = cleanText(req.body.job_title, 150);
        const duration = cleanText(req.body.duration, 100);
        const description = cleanText(req.body.description, 4000);

        if (!company || !jobTitle || !duration) {
            return sendError(res, 'Company name, job title, and duration are required.', 422);
        }

        const [result] = await pool.execute(
            'INSERT INTO experience (resume_id, company_name, job_title, duration, description) VALUES (?, ?, ?, ?, ?)',
            [resumeId, company, jobTitle, duration, description || null]
        );

        return sendSuccess(res, { message: 'Experience record added.', experience_id: result.insertId }, 201);
    } catch (err) {
        return next(err);
    }
}

async function updateExperience(req, res, next) {
    try {
        const experienceId = Number(req.params.id || req.body.experience_id || 0);
        if (!Number.isInteger(experienceId) || experienceId <= 0) {
            return sendError(res, 'Invalid experience ID.', 400);
        }

        const [own] = await pool.execute(
            `SELECT ex.experience_id FROM experience ex
             INNER JOIN resumes r ON ex.resume_id = r.resume_id
             WHERE ex.experience_id = ? AND r.user_id = ? LIMIT 1`,
            [experienceId, req.user.user_id]
        );
        if (!own.length) {
            return sendError(res, 'Experience record not found or access denied.', 404);
        }

        const company = cleanText(req.body.company_name, 200);
        const jobTitle = cleanText(req.body.job_title, 150);
        const duration = cleanText(req.body.duration, 100);
        const description = cleanText(req.body.description, 4000);

        if (!company || !jobTitle || !duration) {
            return sendError(res, 'Company name, job title, and duration are required.', 422);
        }

        await pool.execute(
            'UPDATE experience SET company_name = ?, job_title = ?, duration = ?, description = ? WHERE experience_id = ?',
            [company, jobTitle, duration, description || null, experienceId]
        );

        return sendSuccess(res, { message: 'Experience record updated.' });
    } catch (err) {
        return next(err);
    }
}

async function deleteExperience(req, res, next) {
    try {
        const experienceId = Number(req.params.id || (req.body && req.body.experience_id) || req.query.experience_id || 0);
        if (!Number.isInteger(experienceId) || experienceId <= 0) {
            return sendError(res, 'Invalid experience ID.', 400);
        }

        const [result] = await pool.execute(
            `DELETE ex FROM experience ex
             INNER JOIN resumes r ON ex.resume_id = r.resume_id
             WHERE ex.experience_id = ? AND r.user_id = ?`,
            [experienceId, req.user.user_id]
        );
        if (result.affectedRows === 0) {
            return sendError(res, 'Experience record not found or access denied.', 404);
        }

        return sendSuccess(res, { message: 'Experience record deleted.' });
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    listEducation,
    createEducation,
    updateEducation,
    deleteEducation,
    listSkills,
    createOrUpsertSkill,
    updateSkill,
    deleteSkill,
    listProjects,
    createProject,
    updateProject,
    deleteProject,
    listExperience,
    createExperience,
    updateExperience,
    deleteExperience,
};
