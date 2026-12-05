<?php
/**
 * GET /backend/api/resume-list.php
 * Lists all resumes owned by the authenticated user.
 */

require_once __DIR__ . '/../config/session.php';

initAppSession();
requireMethod(['GET']);
$userId = requireAuth();

try {
    $pdo = getDbConnection();

    $stmt = $pdo->prepare(
        'SELECT r.resume_id, r.resume_title, r.full_name, r.target_role, r.created_at, r.updated_at,
                (SELECT COUNT(*) FROM resume_skills rs WHERE rs.resume_id = r.resume_id) AS skill_count,
                (SELECT COUNT(*) FROM projects p WHERE p.resume_id = r.resume_id) AS project_count,
                (SELECT COUNT(*) FROM education e WHERE e.resume_id = r.resume_id) AS education_count,
                (SELECT COUNT(*) FROM experience ex WHERE ex.resume_id = r.resume_id) AS experience_count
         FROM resumes r
         WHERE r.user_id = :user_id
         ORDER BY r.updated_at DESC'
    );
    $stmt->execute([':user_id' => $userId]);

    sendJson([
        'success' => true,
        'resumes' => $stmt->fetchAll(),
    ]);
} catch (PDOException $e) {
    error_log('Resume list error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Failed to fetch resumes.'], 500);
}
