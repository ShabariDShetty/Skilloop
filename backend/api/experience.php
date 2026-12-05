<?php
/**
 * GET / POST / PUT / DELETE /backend/api/experience.php
 * Full CRUD for experience records belonging to a user's resume.
 */

require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../config/resume_helpers.php';

initAppSession();
$method = requireMethod(['GET', 'POST', 'PUT', 'DELETE']);
$userId = requireAuth();
$pdo = getDbConnection();

try {
    if ($method === 'GET') {
        $resumeId = (int) ($_GET['resume_id'] ?? 0);
        assertResumeOwnership($pdo, $resumeId, $userId);

        $stmt = $pdo->prepare(
            'SELECT experience_id, resume_id, company_name, job_title, duration, description
             FROM experience WHERE resume_id = :resume_id ORDER BY experience_id ASC'
        );
        $stmt->execute([':resume_id' => $resumeId]);

        sendJson(['success' => true, 'experience' => $stmt->fetchAll()]);
    }

    $input = readJsonInput();
    requireCsrfToken($input);

    if ($method === 'POST') {
        $resumeId = (int) ($input['resume_id'] ?? 0);
        assertResumeOwnership($pdo, $resumeId, $userId);

        $company = cleanText($input['company_name'] ?? '', 200);
        $jobTitle = cleanText($input['job_title'] ?? '', 150);
        $duration = cleanText($input['duration'] ?? '', 100);
        $description = cleanText($input['description'] ?? '', 4000);

        if ($company === '' || $jobTitle === '' || $duration === '') {
            sendJson(['success' => false, 'error' => 'Company name, job title, and duration are required.'], 422);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO experience (resume_id, company_name, job_title, duration, description)
             VALUES (:resume_id, :company_name, :job_title, :duration, :description)'
        );
        $stmt->execute([
            ':resume_id' => $resumeId,
            ':company_name' => $company,
            ':job_title' => $jobTitle,
            ':duration' => $duration,
            ':description' => $description !== '' ? $description : null,
        ]);

        sendJson([
            'success' => true,
            'message' => 'Experience record added.',
            'experience_id' => (int) $pdo->lastInsertId(),
        ], 201);
    }

    if ($method === 'PUT') {
        $experienceId = (int) ($input['experience_id'] ?? 0);
        if ($experienceId <= 0) {
            sendJson(['success' => false, 'error' => 'Invalid experience ID.'], 400);
        }

        $ownStmt = $pdo->prepare(
            'SELECT ex.experience_id FROM experience ex
             INNER JOIN resumes r ON ex.resume_id = r.resume_id
             WHERE ex.experience_id = :experience_id AND r.user_id = :user_id LIMIT 1'
        );
        $ownStmt->execute([':experience_id' => $experienceId, ':user_id' => $userId]);
        if (!$ownStmt->fetch()) {
            sendJson(['success' => false, 'error' => 'Experience record not found or access denied.'], 404);
        }

        $company = cleanText($input['company_name'] ?? '', 200);
        $jobTitle = cleanText($input['job_title'] ?? '', 150);
        $duration = cleanText($input['duration'] ?? '', 100);
        $description = cleanText($input['description'] ?? '', 4000);

        if ($company === '' || $jobTitle === '' || $duration === '') {
            sendJson(['success' => false, 'error' => 'Company name, job title, and duration are required.'], 422);
        }

        $updStmt = $pdo->prepare(
            'UPDATE experience
             SET company_name = :company_name, job_title = :job_title, duration = :duration, description = :description
             WHERE experience_id = :experience_id'
        );
        $updStmt->execute([
            ':company_name' => $company,
            ':job_title' => $jobTitle,
            ':duration' => $duration,
            ':description' => $description !== '' ? $description : null,
            ':experience_id' => $experienceId,
        ]);

        sendJson(['success' => true, 'message' => 'Experience record updated.']);
    }

    // DELETE
    $experienceId = (int) ($input['experience_id'] ?? $_GET['experience_id'] ?? 0);
    if ($experienceId <= 0) {
        sendJson(['success' => false, 'error' => 'Invalid experience ID.'], 400);
    }

    $delStmt = $pdo->prepare(
        'DELETE ex FROM experience ex
         INNER JOIN resumes r ON ex.resume_id = r.resume_id
         WHERE ex.experience_id = :experience_id AND r.user_id = :user_id'
    );
    $delStmt->execute([':experience_id' => $experienceId, ':user_id' => $userId]);

    if ($delStmt->rowCount() === 0) {
        sendJson(['success' => false, 'error' => 'Experience record not found or access denied.'], 404);
    }

    sendJson(['success' => true, 'message' => 'Experience record deleted.']);
} catch (PDOException $e) {
    error_log('Experience CRUD error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Failed to process experience request.'], 500);
}
