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
    KEY idx_resumes_user_id (user_id),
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
    KEY idx_uploaded_resumes_user_id (user_id),
    CONSTRAINT fk_uploaded_resumes_user FOREIGN KEY (user_id) REFERENCES users (user_id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
`;

async function initDatabase() {
    const candidatePaths = [
        path.join(__dirname, '..', 'database', 'database.sql'),
        path.join(__dirname, '..', '..', 'database', 'database.sql'),
    ];
    const existingSqlPath = candidatePaths.find((p) => fs.existsSync(p));
    let sql = existingSqlPath ? fs.readFileSync(existingSqlPath, 'utf8') : FALLBACK_SCHEMA_SQL;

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
        const [tables] = await conn.query(`SHOW TABLES FROM \`${targetDb.replace(/`/g, '')}\``);
        const tableNames = tables.map((row) => Object.values(row)[0]);
        console.log(`Database "${targetDb}" initialized successfully. Tables:`, tableNames);
        return tableNames;
    } finally {
        await conn.end();
    }
}

if (require.main === module) {
    initDatabase().catch((err) => {
        console.error('Failed to initialize database:', err.code || err.message);
        process.exit(1);
    });
}

module.exports = { initDatabase };
