<?php
/**
 * GET /backend/api/dashboard.php
 * Returns live dashboard summary metrics, recent resumes, skills, and AI recommendations from MySQL.
 */

require_once __DIR__ . '/../config/session.php';

initAppSession();
requireMethod(['GET']);
$userId = requireAuth();

try {
    $pdo = getDbConnection();

    $userStmt = $pdo->prepare(
        'SELECT user_id, full_name, email, created_at FROM users WHERE user_id = :user_id LIMIT 1'
    );
    $userStmt->execute([':user_id' => $userId]);
    $user = $userStmt->fetch();

    if (!$user) {
        sendJson(['success' => false, 'error' => 'User record not found.'], 404);
    }

    $countsStmt = $pdo->prepare(
        'SELECT
            (SELECT COUNT(*) FROM resumes WHERE user_id = :u1) AS total_resumes,
            (SELECT COUNT(*) FROM skills WHERE user_id = :u2) AS total_skills,
            (SELECT COUNT(*) FROM ai_recommendations WHERE user_id = :u3) AS total_recommendations,
            (SELECT COUNT(*) FROM uploaded_resumes WHERE user_id = :u4) AS total_uploads'
    );
    $countsStmt->execute([':u1' => $userId, ':u2' => $userId, ':u3' => $userId, ':u4' => $userId]);
    $counts = $countsStmt->fetch();

    $resumesStmt = $pdo->prepare(
        'SELECT r.resume_id, r.resume_title, r.target_role, r.created_at, r.updated_at,
                (SELECT COUNT(*) FROM resume_skills rs WHERE rs.resume_id = r.resume_id) AS skill_count,
                (SELECT COUNT(*) FROM projects p WHERE p.resume_id = r.resume_id) AS project_count,
                (SELECT COUNT(*) FROM education e WHERE e.resume_id = r.resume_id) AS education_count
         FROM resumes r
         WHERE r.user_id = :user_id
         ORDER BY r.updated_at DESC
         LIMIT 6'
    );
    $resumesStmt->execute([':user_id' => $userId]);
    $recentResumes = $resumesStmt->fetchAll();

    $skillsStmt = $pdo->prepare(
        'SELECT skill_id, skill_name, category, proficiency
         FROM skills
         WHERE user_id = :user_id
         ORDER BY skill_id DESC
         LIMIT 12'
    );
    $skillsStmt->execute([':user_id' => $userId]);
    $savedSkills = $skillsStmt->fetchAll();

    $recStmt = $pdo->prepare(
        'SELECT recommendation_id, target_role, recommended_skills, improvement_suggestions, created_at
         FROM ai_recommendations
         WHERE user_id = :user_id
         ORDER BY created_at DESC
         LIMIT 3'
    );
    $recStmt->execute([':user_id' => $userId]);
    $recommendations = $recStmt->fetchAll();

    sendJson([
        'success' => true,
        'user' => $user,
        'stats' => [
            'total_resumes' => (int) ($counts['total_resumes'] ?? 0),
            'total_skills' => (int) ($counts['total_skills'] ?? 0),
            'total_recommendations' => (int) ($counts['total_recommendations'] ?? 0),
            'total_uploads' => (int) ($counts['total_uploads'] ?? 0),
        ],
        'recent_resumes' => $recentResumes,
        'saved_skills' => $savedSkills,
        'recent_recommendations' => $recommendations,
    ]);
} catch (PDOException $e) {
    error_log('Dashboard error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Failed to load dashboard data.'], 500);
}
