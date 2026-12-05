'use strict';

const { cleanText, isValidEmail, validateOptionalUrl, parseOptionalYear } = require('../utils/validators');

async function assertResumeOwnership(conn, resumeId, userId) {
    const id = Number(resumeId);
    if (!Number.isInteger(id) || id <= 0) {
        const err = new Error('Invalid resume ID.');
        err.statusCode = 400;
        throw err;
    }

    const [rows] = await conn.execute(
        `SELECT resume_id, user_id, resume_title, full_name, email, phone, location,
                linkedin_url, portfolio_url, target_role, career_objective, professional_summary,
                created_at, updated_at
         FROM resumes
         WHERE resume_id = ? AND user_id = ?
         LIMIT 1`,
        [id, userId]
    );

    if (!rows.length) {
        const err = new Error('Resume not found or access denied.');
        err.statusCode = 404;
        throw err;
    }

    return rows[0];
}

function extractResumePayload(body) {
    const targetRole = cleanText(body.target_role, 150);
    let resumeTitle = cleanText(body.resume_title, 150);
    const fullName = cleanText(body.full_name, 100);
    const email = cleanText(body.email, 150).toLowerCase();
    const phone = cleanText(body.phone, 30);
    const location = cleanText(body.location, 120);
    const linkedin = validateOptionalUrl(body.linkedin_url, 255);
    const portfolio = validateOptionalUrl(body.portfolio_url, 255);
    const careerObjective = cleanText(body.career_objective, 3000);
    const professionalSummary = cleanText(body.professional_summary, 5000);

    if (!resumeTitle) {
        resumeTitle = targetRole ? `${targetRole} Resume` : 'My Resume';
    }
    if (!fullName) {
        const err = new Error('Full name is required in Personal Information.');
        err.statusCode = 422;
        throw err;
    }
    if (!email || !isValidEmail(email)) {
        const err = new Error('A valid email address is required in Personal Information.');
        err.statusCode = 422;
        throw err;
    }
    if (!targetRole) {
        const err = new Error('Target job role is required in Career Information.');
        err.statusCode = 422;
        throw err;
    }
    if (linkedin === null) {
        const err = new Error('Please enter a valid LinkedIn URL.');
        err.statusCode = 422;
        throw err;
    }
    if (portfolio === null) {
        const err = new Error('Please enter a valid Portfolio URL.');
        err.statusCode = 422;
        throw err;
    }

    return {
        resume_title: resumeTitle,
        full_name: fullName,
        email,
        phone: phone || null,
        location: location || null,
        linkedin_url: linkedin || null,
        portfolio_url: portfolio || null,
        target_role: targetRole,
        career_objective: careerObjective || null,
        professional_summary: professionalSummary || null,
    };
}

async function syncResumeEducation(conn, resumeId, items) {
    await conn.execute('DELETE FROM education WHERE resume_id = ?', [resumeId]);

    for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const institution = cleanText(item.institution, 200);
        const degree = cleanText(item.degree, 150);
        const field = cleanText(item.field_of_study, 150);

        if (!institution && !degree && !field) continue;
        if (!institution || !degree || !field) {
            const err = new Error('Each education entry requires institution, degree, and field of study.');
            err.statusCode = 422;
            throw err;
        }

        const startYear = parseOptionalYear(item.start_year);
        const gradYear = parseOptionalYear(item.graduation_year);
        if (startYear === false || gradYear === false) {
            const err = new Error('Education years must be valid 4-digit years (1950-2040).');
            err.statusCode = 422;
            throw err;
        }

        const grade = cleanText(item.grade, 30);

        await conn.execute(
            `INSERT INTO education (resume_id, institution, degree, field_of_study, start_year, graduation_year, grade)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [resumeId, institution, degree, field, startYear, gradYear, grade || null]
        );
    }
}

async function syncResumeSkills(conn, userId, resumeId, items) {
    await conn.execute('DELETE FROM resume_skills WHERE resume_id = ?', [resumeId]);

    for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const skillName = cleanText(item.skill_name, 100);
        if (!skillName) continue;

        const category = cleanText(item.category || 'Technical', 100) || 'Technical';
        const proficiency = cleanText(item.proficiency || 'Intermediate', 50) || 'Intermediate';

        const [existing] = await conn.execute(
            'SELECT skill_id FROM skills WHERE user_id = ? AND skill_name = ? LIMIT 1',
            [userId, skillName]
        );

        let skillId;
        if (existing.length) {
            skillId = existing[0].skill_id;
            await conn.execute(
                'UPDATE skills SET category = ?, proficiency = ? WHERE skill_id = ? AND user_id = ?',
                [category, proficiency, skillId, userId]
            );
        } else {
            const [ins] = await conn.execute(
                'INSERT INTO skills (user_id, skill_name, category, proficiency) VALUES (?, ?, ?, ?)',
                [userId, skillName, category, proficiency]
            );
            skillId = ins.insertId;
        }

        await conn.execute(
            'INSERT IGNORE INTO resume_skills (resume_id, skill_id) VALUES (?, ?)',
            [resumeId, skillId]
        );
    }
}

async function syncResumeProjects(conn, resumeId, items) {
    await conn.execute('DELETE FROM projects WHERE resume_id = ?', [resumeId]);

    for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const title = cleanText(item.project_title, 200);
        const description = cleanText(item.description, 4000);
        const technologies = cleanText(item.technologies, 1000);

        if (!title && !description && !technologies) continue;
        if (!title || !description) {
            const err = new Error('Each project entry requires a project title and description.');
            err.statusCode = 422;
            throw err;
        }

        await conn.execute(
            'INSERT INTO projects (resume_id, project_title, description, technologies) VALUES (?, ?, ?, ?)',
            [resumeId, title, description, technologies || null]
        );
    }
}

async function syncResumeExperience(conn, resumeId, items) {
    await conn.execute('DELETE FROM experience WHERE resume_id = ?', [resumeId]);

    for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const company = cleanText(item.company_name, 200);
        const jobTitle = cleanText(item.job_title, 150);
        const duration = cleanText(item.duration, 100);
        const description = cleanText(item.description, 4000);

        if (!company && !jobTitle && !duration && !description) continue;
        if (!company || !jobTitle || !duration) {
            const err = new Error('Each experience entry requires company name, job title, and duration.');
            err.statusCode = 422;
            throw err;
        }

        await conn.execute(
            'INSERT INTO experience (resume_id, company_name, job_title, duration, description) VALUES (?, ?, ?, ?, ?)',
            [resumeId, company, jobTitle, duration, description || null]
        );
    }
}

async function fetchCompleteResume(conn, resumeId, userId) {
    const resume = await assertResumeOwnership(conn, resumeId, userId);

    const [education] = await conn.execute(
        `SELECT education_id, resume_id, institution, degree, field_of_study, start_year, graduation_year, grade
         FROM education WHERE resume_id = ? ORDER BY graduation_year DESC, education_id ASC`,
        [resume.resume_id]
    );

    const [skills] = await conn.execute(
        `SELECT s.skill_id, s.skill_name, s.category, s.proficiency
         FROM resume_skills rs
         INNER JOIN skills s ON rs.skill_id = s.skill_id
         WHERE rs.resume_id = ? AND s.user_id = ?
         ORDER BY s.category ASC, s.skill_name ASC`,
        [resume.resume_id, userId]
    );

    const [projects] = await conn.execute(
        'SELECT project_id, resume_id, project_title, description, technologies FROM projects WHERE resume_id = ? ORDER BY project_id ASC',
        [resume.resume_id]
    );

    const [experience] = await conn.execute(
        'SELECT experience_id, resume_id, company_name, job_title, duration, description FROM experience WHERE resume_id = ? ORDER BY experience_id ASC',
        [resume.resume_id]
    );

    return {
        ...resume,
        education,
        skills,
        projects,
        experience,
    };
}

module.exports = {
    assertResumeOwnership,
    extractResumePayload,
    syncResumeEducation,
    syncResumeSkills,
    syncResumeProjects,
    syncResumeExperience,
    fetchCompleteResume,
};
