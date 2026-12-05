-- ============================================================================
-- SKILL LOOP - MySQL Database Schema & Sample Data
-- Database: skill_loop_db
-- Engine: InnoDB | Charset: utf8mb4
-- ============================================================================

CREATE DATABASE IF NOT EXISTS skill_loop_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE skill_loop_db;

-- ----------------------------------------------------------------------------
-- TABLE 1: users
-- ----------------------------------------------------------------------------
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

-- ----------------------------------------------------------------------------
-- TABLE 2: resumes
-- ----------------------------------------------------------------------------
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
    CONSTRAINT fk_resumes_user
        FOREIGN KEY (user_id) REFERENCES users (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- TABLE 3: education
-- ----------------------------------------------------------------------------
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
    CONSTRAINT fk_education_resume
        FOREIGN KEY (resume_id) REFERENCES resumes (resume_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- TABLE 4: skills
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS skills (
    skill_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    skill_name VARCHAR(100) NOT NULL,
    category VARCHAR(100) NOT NULL DEFAULT 'Technical',
    proficiency VARCHAR(50) NOT NULL DEFAULT 'Intermediate',
    PRIMARY KEY (skill_id),
    KEY idx_skills_user_id (user_id),
    UNIQUE KEY uq_user_skill_name (user_id, skill_name),
    CONSTRAINT fk_skills_user
        FOREIGN KEY (user_id) REFERENCES users (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- TABLE 5: resume_skills (Many-to-Many junction between resumes and skills)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS resume_skills (
    id INT NOT NULL AUTO_INCREMENT,
    resume_id INT NOT NULL,
    skill_id INT NOT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uq_resume_skill (resume_id, skill_id),
    KEY idx_resume_skills_resume_id (resume_id),
    KEY idx_resume_skills_skill_id (skill_id),
    CONSTRAINT fk_resume_skills_resume
        FOREIGN KEY (resume_id) REFERENCES resumes (resume_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE,
    CONSTRAINT fk_resume_skills_skill
        FOREIGN KEY (skill_id) REFERENCES skills (skill_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- TABLE 6: projects
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS projects (
    project_id INT NOT NULL AUTO_INCREMENT,
    resume_id INT NOT NULL,
    project_title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    technologies TEXT NULL,
    PRIMARY KEY (project_id),
    KEY idx_projects_resume_id (resume_id),
    CONSTRAINT fk_projects_resume
        FOREIGN KEY (resume_id) REFERENCES resumes (resume_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- TABLE 7: experience
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS experience (
    experience_id INT NOT NULL AUTO_INCREMENT,
    resume_id INT NOT NULL,
    company_name VARCHAR(200) NOT NULL,
    job_title VARCHAR(150) NOT NULL,
    duration VARCHAR(100) NOT NULL,
    description TEXT NULL,
    PRIMARY KEY (experience_id),
    KEY idx_experience_resume_id (resume_id),
    CONSTRAINT fk_experience_resume
        FOREIGN KEY (resume_id) REFERENCES resumes (resume_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- TABLE 8: ai_recommendations
-- ----------------------------------------------------------------------------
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
    CONSTRAINT fk_ai_recommendations_user
        FOREIGN KEY (user_id) REFERENCES users (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- TABLE 9: uploaded_resumes
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS uploaded_resumes (
    upload_id INT NOT NULL AUTO_INCREMENT,
    user_id INT NOT NULL,
    original_filename VARCHAR(255) NOT NULL,
    stored_filename VARCHAR(255) NOT NULL,
    extracted_text LONGTEXT NOT NULL,
    uploaded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (upload_id),
    KEY idx_uploaded_resumes_user_id (user_id),
    CONSTRAINT fk_uploaded_resumes_user
        FOREIGN KEY (user_id) REFERENCES users (user_id)
        ON DELETE CASCADE
        ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================================
-- SAMPLE SEED DATA (For Relational Schema Demonstration)
-- Note: Create your own account via frontend/signup.html so PHP password_hash()
-- generates a valid password hash for login.
-- ============================================================================

INSERT INTO users (user_id, full_name, email, password, phone, location, linkedin_url, portfolio_url)
VALUES
(1, 'Aarav Sharma', 'demo@skillloop.edu', '$2y$10$samplePlaceholderHashOnlyUseSignupPageToRegister000000', '+91 98765 43210', 'Bengaluru, India', 'https://linkedin.com/in/aarav-sharma', 'https://aaravsharma.dev')
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name);

INSERT INTO resumes (resume_id, user_id, resume_title, full_name, email, phone, location, linkedin_url, portfolio_url, target_role, career_objective, professional_summary)
VALUES
(1, 1, 'Full Stack Web Developer Resume', 'Aarav Sharma', 'demo@skillloop.edu', '+91 98765 43210', 'Bengaluru, India', 'https://linkedin.com/in/aarav-sharma', 'https://aaravsharma.dev', 'Junior Full Stack Developer',
 'Seeking an entry-level Full Stack Developer role to build scalable, accessible web applications using PHP, MySQL, and modern JavaScript.',
 'Computer Science undergraduate with hands-on experience designing relational MySQL databases, building secure REST APIs in PHP, and crafting responsive user interfaces in HTML5, CSS3, and Vanilla JavaScript.')
ON DUPLICATE KEY UPDATE resume_title = VALUES(resume_title);

INSERT INTO education (education_id, resume_id, institution, degree, field_of_study, start_year, graduation_year, grade)
VALUES
(1, 1, 'National Institute of Technology', 'B.Tech', 'Computer Science and Engineering', 2022, 2026, '8.74 CGPA')
ON DUPLICATE KEY UPDATE institution = VALUES(institution);

INSERT INTO skills (skill_id, user_id, skill_name, category, proficiency)
VALUES
(1, 1, 'HTML5 & CSS3', 'Frontend', 'Advanced'),
(2, 1, 'JavaScript (ES6+)', 'Frontend', 'Intermediate'),
(3, 1, 'PHP & PDO', 'Backend', 'Intermediate'),
(4, 1, 'MySQL', 'Database', 'Intermediate'),
(5, 1, 'Git & GitHub', 'Tools', 'Intermediate')
ON DUPLICATE KEY UPDATE proficiency = VALUES(proficiency);

INSERT INTO resume_skills (id, resume_id, skill_id)
VALUES
(1, 1, 1),
(2, 1, 2),
(3, 1, 3),
(4, 1, 4),
(5, 1, 5)
ON DUPLICATE KEY UPDATE skill_id = VALUES(skill_id);

INSERT INTO projects (project_id, resume_id, project_title, description, technologies)
VALUES
(1, 1, 'Campus Event Management Portal',
 'Designed and implemented a multi-role web portal for college clubs to schedule events, manage student registrations, and export attendance sheets.',
 'HTML5, CSS3, JavaScript, PHP, MySQL'),
(2, 1, 'Personal Expense Tracker',
 'Built a responsive budgeting dashboard with category filtering, monthly summaries, and secure session-based user authentication.',
 'PHP PDO, MySQL, Vanilla JavaScript, Charting')
ON DUPLICATE KEY UPDATE project_title = VALUES(project_title);

INSERT INTO experience (experience_id, resume_id, company_name, job_title, duration, description)
VALUES
(1, 1, 'TechNova Solutions', 'Web Development Intern', 'May 2025 - Jul 2025',
 'Collaborated with senior engineers to optimize MySQL queries, build form validation modules, and improve responsive layouts across mobile viewports.')
ON DUPLICATE KEY UPDATE company_name = VALUES(company_name);

INSERT INTO ai_recommendations (recommendation_id, user_id, target_role, recommended_skills, improvement_suggestions)
VALUES
(1, 1, 'Junior Full Stack Developer',
 '["REST API Security", "Docker Basics", "Automated Testing (PHPUnit)", "SQL Query Optimization"]',
 'Quantify performance improvements in your internship bullet points and add a brief architectural note to each project description.')
ON DUPLICATE KEY UPDATE target_role = VALUES(target_role);
