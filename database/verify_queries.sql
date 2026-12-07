-- ============================================================================
-- SKILL LOOP - Database Verification & DBMS Demo Queries
-- For Railway MySQL (SkillLoop Railway in Workbench), keep: USE railway;
-- For local laptop MySQL (Local instance MySQL80), change to: USE skill_loop_db;
-- ============================================================================

USE railway;

-- 1. All tables and views in the database
SHOW FULL TABLES;

-- 2. Registered users, bcrypt password hash preview, login count & last login
SELECT
    user_id,
    full_name,
    email,
    LEFT(password, 20) AS bcrypt_hash_preview,
    login_count,
    last_login_at,
    created_at
FROM users
ORDER BY user_id DESC;

-- 3. Unified per-user summary view
SELECT *
FROM v_user_login_overview
ORDER BY user_id DESC;

-- 4. SIGNUP / LOGIN / LOGOUT audit trail
SELECT
    lh.login_id,
    u.full_name,
    lh.email,
    lh.event_type,
    lh.ip_address,
    lh.created_at
FROM login_history lh
INNER JOIN users u ON u.user_id = lh.user_id
ORDER BY lh.login_id DESC;

-- 5. Active logged-in sessions stored in MySQL
SELECT
    us.session_id,
    u.user_id,
    u.full_name,
    u.email,
    FROM_UNIXTIME(us.expires / 1000) AS expires_at,
    us.updated_at
FROM user_sessions us
LEFT JOIN users u ON u.user_id = us.user_id
ORDER BY us.updated_at DESC;

-- 6. Resumes joined with Users, Education, Experience, Projects & Skills
SELECT
    u.user_id,
    u.full_name AS account_owner,
    r.resume_id,
    r.resume_title,
    r.target_role,
    COUNT(DISTINCT e.education_id) AS education_entries,
    COUNT(DISTINCT ex.experience_id) AS experience_entries,
    COUNT(DISTINCT p.project_id) AS project_entries,
    COUNT(DISTINCT rs.skill_id) AS linked_skills,
    r.updated_at
FROM users u
INNER JOIN resumes r ON r.user_id = u.user_id
LEFT JOIN education e ON e.resume_id = r.resume_id
LEFT JOIN experience ex ON ex.resume_id = r.resume_id
LEFT JOIN projects p ON p.resume_id = r.resume_id
LEFT JOIN resume_skills rs ON rs.resume_id = r.resume_id
GROUP BY u.user_id, u.full_name, r.resume_id, r.resume_title, r.target_role, r.updated_at
ORDER BY r.updated_at DESC;

-- 7. User skills
SELECT
    u.user_id,
    u.full_name,
    s.skill_name,
    s.category,
    s.proficiency
FROM skills s
INNER JOIN users u ON u.user_id = s.user_id
ORDER BY u.user_id, s.skill_id;

-- 8. Study plan progress
SELECT
    u.user_id,
    u.full_name,
    sp.week_key,
    sp.completed,
    sp.updated_at
FROM study_plan_progress sp
INNER JOIN users u ON u.user_id = sp.user_id
ORDER BY sp.updated_at DESC;

-- 9. Uploaded resumes
SELECT
    u.full_name,
    ur.upload_id,
    ur.original_filename,
    LENGTH(ur.extracted_text) AS text_chars,
    ur.uploaded_at
FROM uploaded_resumes ur
INNER JOIN users u ON u.user_id = ur.user_id
ORDER BY ur.uploaded_at DESC;

-- 10. AI recommendations
SELECT
    u.full_name,
    ar.recommendation_id,
    ar.target_role,
    ar.recommended_skills,
    ar.created_at
FROM ai_recommendations ar
INNER JOIN users u ON u.user_id = ar.user_id
ORDER BY ar.created_at DESC;

-- 11. Foreign key constraints across all normalized tables
SELECT
    TABLE_NAME,
    COLUMN_NAME,
    CONSTRAINT_NAME,
    REFERENCED_TABLE_NAME,
    REFERENCED_COLUMN_NAME
FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
WHERE TABLE_SCHEMA = DATABASE()
  AND REFERENCED_TABLE_NAME IS NOT NULL
ORDER BY TABLE_NAME, CONSTRAINT_NAME;
