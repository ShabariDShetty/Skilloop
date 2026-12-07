'use strict';

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');
const { buildPoolConfig } = require('../config/db');

const FALLBACK_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
    user_id INT NOT NULL AUTO_INCREMENT,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    password VARCHAR(255) NOT NULL,
    phone VARCHAR(30) NULL DEFAULT NULL,
    location VARCHAR(120) NULL DEFAULT NULL,
    linkedin_url VARCHAR(255) NULL DEFAULT NULL,
    portfolio_url VARCHAR(255) NULL DEFAULT NULL,
    last_login_at TIMESTAMP NULL DEFAULT NULL,
    login_count INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id),
    UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resumes (
    resume_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    resume_title VARCHAR(150) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    email VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NULL DEFAULT NULL,
    location VARCHAR(120) NULL DEFAULT NULL,
    linkedin_url VARCHAR(255) NULL DEFAULT NULL,
    portfolio_url VARCHAR(255) NULL DEFAULT NULL,
    target_role VARCHAR(150) NOT NULL,
    career_objective TEXT NULL,
    professional_summary TEXT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (resume_id),
    UNIQUE KEY uq_resumes_user_id (user_id),
    KEY idx_resumes_updated_at (updated_at),
    CONSTRAINT fk_resumes_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS education (
    education_id INT NOT NULL AUTO_INCREMENT,
    resume_id INT NOT NULL,
    institution VARCHAR(200) NOT NULL,
    degree VARCHAR(150) NOT NULL,
    field_of_study VARCHAR(150) NOT NULL,
    start_year YEAR NULL DEFAULT NULL,
    graduation_year YEAR NULL DEFAULT NULL,
    grade VARCHAR(30) NULL DEFAULT NULL,
    PRIMARY KEY (education_id),
    KEY idx_education_resume_id (resume_id),
    CONSTRAINT fk_education_resume FOREIGN KEY (resume_id) REFERENCES resumes (resume_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS skills (
    skill_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    skill_name VARCHAR(100) NOT NULL,
    category VARCHAR(100) NOT NULL DEFAULT 'Technical',
    proficiency VARCHAR(50) NOT NULL DEFAULT 'Intermediate',
    PRIMARY KEY (skill_id),
    KEY idx_skills_user_id (user_id),
    UNIQUE KEY uq_user_skill_name (user_id, skill_name),
    CONSTRAINT fk_skills_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resume_skills (
    id INT NOT NULL AUTO_INCREMENT,
    resume_id INT NOT NULL,
    skill_id INT NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_resume_skill (resume_id, skill_id),
    KEY idx_resume_skills_resume_id (resume_id),
    KEY idx_resume_skills_skill_id (skill_id),
    CONSTRAINT fk_resume_skills_resume FOREIGN KEY (resume_id) REFERENCES resumes (resume_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_resume_skills_skill FOREIGN KEY (skill_id) REFERENCES skills (skill_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS projects (
    project_id INT NOT NULL AUTO_INCREMENT,
    resume_id INT NOT NULL,
    project_title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    technologies TEXT NULL,
    PRIMARY KEY (project_id),
    KEY idx_projects_resume_id (resume_id),
    CONSTRAINT fk_projects_resume FOREIGN KEY (resume_id) REFERENCES resumes (resume_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS experience (
    experience_id INT NOT NULL AUTO_INCREMENT,
    resume_id INT NOT NULL,
    company_name VARCHAR(200) NOT NULL,
    job_title VARCHAR(150) NOT NULL,
    duration VARCHAR(100) NOT NULL,
    description TEXT NULL,
    PRIMARY KEY (experience_id),
    KEY idx_experience_resume_id (resume_id),
    CONSTRAINT fk_experience_resume FOREIGN KEY (resume_id) REFERENCES resumes (resume_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ai_recommendations (
    recommendation_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    target_role VARCHAR(150) NOT NULL,
    recommended_skills TEXT NOT NULL,
    improvement_suggestions TEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (recommendation_id),
    KEY idx_ai_recommendations_user_id (user_id),
    KEY idx_ai_recommendations_created_at (created_at),
    CONSTRAINT fk_ai_recommendations_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS uploaded_resumes (
    upload_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    stored_filename VARCHAR(255) NOT NULL,
    extracted_text LONGTEXT NOT NULL,
    uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (upload_id),
    UNIQUE KEY uq_uploaded_resumes_user_id (user_id),
    CONSTRAINT fk_uploaded_resumes_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS user_sessions (
    session_id VARCHAR(128) NOT NULL,
    user_id INT NULL DEFAULT NULL,
    expires BIGINT UNSIGNED NOT NULL,
    data MEDIUMTEXT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (session_id),
    KEY idx_user_sessions_expires (expires),
    KEY idx_user_sessions_user_id (user_id),
    CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS login_history (
    login_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    email VARCHAR(150) NOT NULL,
    event_type VARCHAR(20) NOT NULL DEFAULT 'LOGIN',
    session_id VARCHAR(128) NULL DEFAULT NULL,
    ip_address VARCHAR(64) NULL DEFAULT NULL,
    user_agent VARCHAR(255) NULL DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (login_id),
    KEY idx_login_history_user_id (user_id),
    KEY idx_login_history_created_at (created_at),
    CONSTRAINT fk_login_history_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS study_plan_progress (
    progress_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    week_key VARCHAR(40) NOT NULL,
    completed TINYINT(1) NOT NULL DEFAULT 0,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (progress_id),
    UNIQUE KEY uq_study_plan_user_week (user_id, week_key),
    CONSTRAINT fk_study_plan_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

/**
 * Idempotently ensure auth session, login history, study plan tables, and
 * users tracking columns exist on an already-initialized database.
 */
async function ensureTrackingSchema(conn) {
    await conn.query('DROP TRIGGER IF EXISTS trg_users_after_insert');
    await conn.query('DROP PROCEDURE IF EXISTS sp_seed_user_starter_data');

    const [colRows] = await conn.execute(
        `SELECT COLUMN_NAME
         FROM INFORMATION_SCHEMA.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'users' AND COLUMN_NAME IN ('last_login_at', 'login_count')`
    );
    const existingCols = new Set(colRows.map((r) => r.COLUMN_NAME));
    if (!existingCols.has('last_login_at')) {
        await conn.query('ALTER TABLE users ADD COLUMN last_login_at TIMESTAMP NULL DEFAULT NULL AFTER portfolio_url');
    }
    if (!existingCols.has('login_count')) {
        await conn.query('ALTER TABLE users ADD COLUMN login_count INT NOT NULL DEFAULT 0 AFTER last_login_at');
    }

    await conn.query(`
        CREATE TABLE IF NOT EXISTS user_sessions (
            session_id VARCHAR(128) NOT NULL,
            user_id INT NULL DEFAULT NULL,
            expires BIGINT UNSIGNED NOT NULL,
            data MEDIUMTEXT NULL,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (session_id),
            KEY idx_user_sessions_expires (expires),
            KEY idx_user_sessions_user_id (user_id),
            CONSTRAINT fk_user_sessions_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await conn.query(`
        CREATE TABLE IF NOT EXISTS login_history (
            login_id INT NOT NULL AUTO_INCREMENT,
            user_id INT NOT NULL,
            email VARCHAR(150) NOT NULL,
            event_type VARCHAR(20) NOT NULL DEFAULT 'LOGIN',
            session_id VARCHAR(128) NULL DEFAULT NULL,
            ip_address VARCHAR(64) NULL DEFAULT NULL,
            user_agent VARCHAR(255) NULL DEFAULT NULL,
            created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (login_id),
            KEY idx_login_history_user_id (user_id),
            KEY idx_login_history_created_at (created_at),
            CONSTRAINT fk_login_history_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await conn.query(`
        CREATE TABLE IF NOT EXISTS study_plan_progress (
            progress_id INT NOT NULL AUTO_INCREMENT,
            user_id INT NOT NULL,
            week_key VARCHAR(40) NOT NULL,
            completed TINYINT(1) NOT NULL DEFAULT 0,
            updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            PRIMARY KEY (progress_id),
            UNIQUE KEY uq_study_plan_user_week (user_id, week_key),
            CONSTRAINT fk_study_plan_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await conn.query(`
        CREATE OR REPLACE VIEW v_user_login_overview AS
        SELECT
            u.user_id,
            u.full_name,
            u.email,
            u.phone,
            u.location,
            u.login_count,
            u.last_login_at,
            u.created_at,
            (SELECT COUNT(*) FROM resumes r WHERE r.user_id = u.user_id) AS total_resumes,
            (SELECT COUNT(*) FROM skills s WHERE s.user_id = u.user_id) AS total_skills,
            (SELECT COUNT(*) FROM ai_recommendations a WHERE a.user_id = u.user_id) AS total_recommendations,
            (SELECT COUNT(*) FROM uploaded_resumes up WHERE up.user_id = u.user_id) AS total_uploads,
            (SELECT COUNT(*) FROM user_sessions us WHERE us.user_id = u.user_id AND us.expires > UNIX_TIMESTAMP() * 1000) AS active_sessions
        FROM users u
    `);

    // Enforce 1-to-1 User <-> Resume and User <-> Uploaded Resume constraints cleanly
    const [resUqRows] = await conn.execute(
        `SELECT INDEX_NAME
         FROM INFORMATION_SCHEMA.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'resumes' AND INDEX_NAME = 'uq_resumes_user_id'`
    );
    if (!resUqRows.length) {
        await conn.query(`
            DELETE r1 FROM resumes r1
            INNER JOIN resumes r2
              ON r1.user_id = r2.user_id
             AND (r1.updated_at < r2.updated_at OR (r1.updated_at = r2.updated_at AND r1.resume_id < r2.resume_id))
        `);
        await conn.query('ALTER TABLE resumes ADD UNIQUE KEY uq_resumes_user_id (user_id)');
    }

    const [upUqRows] = await conn.execute(
        `SELECT INDEX_NAME
         FROM INFORMATION_SCHEMA.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'uploaded_resumes' AND INDEX_NAME = 'uq_uploaded_resumes_user_id'`
    );
    if (!upUqRows.length) {
        await conn.query(`
            DELETE u1 FROM uploaded_resumes u1
            INNER JOIN uploaded_resumes u2
              ON u1.user_id = u2.user_id
             AND (u1.uploaded_at < u2.uploaded_at OR (u1.uploaded_at = u2.uploaded_at AND u1.upload_id < u2.upload_id))
        `);
        await conn.query('ALTER TABLE uploaded_resumes ADD UNIQUE KEY uq_uploaded_resumes_user_id (user_id)');
    }
}

async function initDatabase() {
    const candidatePaths = [
        path.join(__dirname, '..', 'database', 'database.sql'),
        path.join(__dirname, '..', '..', 'database', 'database.sql'),
    ];
    const existingSqlPath = candidatePaths.find((p) => fs.existsSync(p));
    let sql = existingSqlPath ? fs.readFileSync(existingSqlPath, 'utf8') : FALLBACK_SCHEMA_SQL;
    sql = sql.replace(/CREATE OR REPLACE VIEW v_user_login_overview[\s\S]*?FROM users u\s*;/i, '');

    const cfg = buildPoolConfig();
    const targetDb = cfg.database || 'skill_loop_db';
    const isUsingDatabaseUrl = Boolean((process.env.DATABASE_URL || '').trim());

    let connConfig;
    if (isUsingDatabaseUrl) {
        sql = sql
            .replace(/CREATE DATABASE IF NOT EXISTS skill_loop_db[\s\S]*?;/i, '')
            .replace(/USE skill_loop_db\s*;/i, '');
        connConfig = {
            ...cfg,
            multipleStatements: true,
        };
    } else {
        const { database, ...withoutDb } = cfg;
        connConfig = {
            ...withoutDb,
            multipleStatements: true,
        };
    }

    const conn = await mysql.createConnection(connConfig);

    try {
        await conn.query(sql);
        if (!isUsingDatabaseUrl) {
            await conn.query(`USE \`${targetDb.replace(/`/g, '')}\``);
        }
        await ensureTrackingSchema(conn);
        const [tables] = await conn.query(`SHOW TABLES FROM \`${targetDb.replace(/`/g, '')}\``);
        const tableNames = tables.map((row) => Object.values(row)[0]);
        console.log(`Database "${targetDb}" initialized successfully. Tables:`, tableNames);
        return tableNames;
    } finally {
        await conn.end();
    }
}

module.exports = {
    initDatabase,
    ensureTrackingSchema,
};

if (require.main === module) {
    initDatabase().catch((err) => {
        console.error('Failed to initialize database:', err.code || err.message);
        process.exit(1);
    });
}
