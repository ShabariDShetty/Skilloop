<?php
/**
 * POST /backend/api/resume-create.php
 * Creates a resume and all related education, skills, projects, and experience rows in a transaction.
 */

require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../config/resume_helpers.php';

initAppSession();
requireMethod(['POST']);
$userId = requireAuth();

$input = readJsonInput();
requireCsrfToken($input);

$core = extractResumePayload($input);
$education = is_array($input['education'] ?? null) ? $input['education'] : [];
$skills = is_array($input['skills'] ?? null) ? $input['skills'] : [];
$projects = is_array($input['projects'] ?? null) ? $input['projects'] : [];
$experience = is_array($input['experience'] ?? null) ? $input['experience'] : [];

$pdo = getDbConnection();

try {
    $pdo->beginTransaction();

    $stmt = $pdo->prepare(
        'INSERT INTO resumes (
            user_id, resume_title, full_name, email, phone, location,
            linkedin_url, portfolio_url, target_role, career_objective, professional_summary
         ) VALUES (
            :user_id, :resume_title, :full_name, :email, :phone, :location,
            :linkedin_url, :portfolio_url, :target_role, :career_objective, :professional_summary
         )'
    );

    $stmt->execute([
        ':user_id' => $userId,
        ':resume_title' => $core['resume_title'],
        ':full_name' => $core['full_name'],
        ':email' => $core['email'],
        ':phone' => $core['phone'],
        ':location' => $core['location'],
        ':linkedin_url' => $core['linkedin_url'],
        ':portfolio_url' => $core['portfolio_url'],
        ':target_role' => $core['target_role'],
        ':career_objective' => $core['career_objective'],
        ':professional_summary' => $core['professional_summary'],
    ]);

    $resumeId = (int) $pdo->lastInsertId();

    syncResumeEducation($pdo, $resumeId, $education);
    syncResumeSkills($pdo, $userId, $resumeId, $skills);
    syncResumeProjects($pdo, $resumeId, $projects);
    syncResumeExperience($pdo, $resumeId, $experience);

    $pdo->commit();

    sendJson([
        'success' => true,
        'message' => 'Resume saved successfully.',
        'resume_id' => $resumeId,
    ], 201);
} catch (InvalidArgumentException $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    sendJson(['success' => false, 'error' => $e->getMessage()], 422);
} catch (Throwable $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log('Resume create error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Failed to save resume. Please try again.'], 500);
}
