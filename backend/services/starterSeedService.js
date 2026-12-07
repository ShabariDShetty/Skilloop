'use strict';

const { pool } = require('../config/db');
const {
    syncResumeEducation,
    syncResumeSkills,
    syncResumeProjects,
    syncResumeExperience,
} = require('./resumeService');

/**
 * Automatically populate starter resume, education, skills, projects, experience,
 * and recommendations when a user logs in or signs up with no existing records yet.
 */
async function ensureUserStarterData(user) {
    if (!user || !user.user_id) return false;
    const userId = Number(user.user_id);
    const fullName = String(user.full_name || 'Student').slice(0, 100);
    const email = String(user.email || '').slice(0, 150);

    const [rows] = await pool.execute(
        `SELECT
            (SELECT COUNT(*) FROM resumes WHERE user_id = ?) AS total_resumes,
            (SELECT COUNT(*) FROM skills WHERE user_id = ?) AS total_skills,
            (SELECT COUNT(*) FROM ai_recommendations WHERE user_id = ?) AS total_recs`,
        [userId, userId, userId]
    );

    const counts = rows[0] || {};
    if (
        Number(counts.total_resumes || 0) > 0 ||
        Number(counts.total_skills || 0) > 0 ||
        Number(counts.total_recs || 0) > 0
    ) {
        return false;
    }

    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [resIns] = await conn.execute(
            `INSERT INTO resumes (
                user_id, resume_title, full_name, email, phone, location,
                target_role, career_objective, professional_summary
             ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                userId,
                `${fullName} - Full Stack Resume`.slice(0, 150),
                fullName,
                email,
                '+91 9876543210',
                'Bengaluru, India',
                'Full Stack Developer',
                'Seeking a Full Stack Developer role building scalable web applications using Node.js, Express, and MySQL.',
                'Engineering student experienced in relational database design, secure REST APIs, and responsive JavaScript interfaces.',
            ]
        );

        const resumeId = resIns.insertId;

        await syncResumeEducation(conn, resumeId, [
            {
                institution: 'BMS College of Engineering',
                degree: 'B.E.',
                field_of_study: 'Computer Science and Engineering',
                start_year: 2024,
                graduation_year: 2027,
                grade: '8.90 CGPA',
            },
        ]);

        await syncResumeSkills(conn, userId, resumeId, [
            { skill_name: 'HTML5 & CSS3', category: 'Frontend', proficiency: 'Advanced' },
            { skill_name: 'JavaScript (ES6+)', category: 'Frontend', proficiency: 'Intermediate' },
            { skill_name: 'Node.js & Express', category: 'Backend', proficiency: 'Intermediate' },
            { skill_name: 'MySQL', category: 'Database', proficiency: 'Advanced' },
        ]);

        await syncResumeProjects(conn, resumeId, [
            {
                project_title: 'Skill Loop Career Portal',
                description: 'Built a full-stack resume builder, PDF/DOCX parser, and interactive skill roadmap.',
                technologies: 'HTML5, CSS3, Node.js, Express, MySQL',
            },
            {
                project_title: 'Student Event Management System',
                description: 'Designed a relational MySQL portal for managing college events and registrations.',
                technologies: 'JavaScript, Express, MySQL',
            },
        ]);

        await syncResumeExperience(conn, resumeId, [
            {
                company_name: 'TechNova Solutions',
                job_title: 'Web Development Intern',
                duration: 'May 2025 - Jul 2025',
                description: 'Optimized SQL queries and built responsive frontend components.',
            },
        ]);

        await conn.execute(
            `INSERT INTO ai_recommendations (user_id, target_role, recommended_skills, improvement_suggestions)
             VALUES (?, ?, ?, ?)`,
            [
                userId,
                'Full Stack Developer',
                JSON.stringify(['REST API Security & Auth', 'Git & GitHub', 'Docker Basics', 'Automated API Testing']),
                'Quantify performance improvements in your project bullets and follow the 4-week learning roadmap.',
            ]
        );

        await conn.commit();
        return true;
    } catch (err) {
        await conn.rollback().catch(() => {});
        console.warn('Starter data seed skipped:', err.message);
        return false;
    } finally {
        conn.release();
    }
}

module.exports = {
    ensureUserStarterData,
};
