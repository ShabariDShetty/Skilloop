<?php
/**
 * GET / POST / PUT / DELETE /backend/api/projects.php
 * Full CRUD for project records belonging to a user's resume.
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
            'SELECT project_id, resume_id, project_title, description, technologies
             FROM projects WHERE resume_id = :resume_id ORDER BY project_id ASC'
        );
        $stmt->execute([':resume_id' => $resumeId]);

        sendJson(['success' => true, 'projects' => $stmt->fetchAll()]);
    }

    $input = readJsonInput();
    requireCsrfToken($input);

    if ($method === 'POST') {
        $resumeId = (int) ($input['resume_id'] ?? 0);
        assertResumeOwnership($pdo, $resumeId, $userId);

        $title = cleanText($input['project_title'] ?? '', 200);
        $description = cleanText($input['description'] ?? '', 4000);
        $technologies = cleanText($input['technologies'] ?? '', 1000);

        if ($title === '' || $description === '') {
            sendJson(['success' => false, 'error' => 'Project title and description are required.'], 422);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO projects (resume_id, project_title, description, technologies)
             VALUES (:resume_id, :project_title, :description, :technologies)'
        );
        $stmt->execute([
            ':resume_id' => $resumeId,
            ':project_title' => $title,
            ':description' => $description,
            ':technologies' => $technologies !== '' ? $technologies : null,
        ]);

        sendJson([
            'success' => true,
            'message' => 'Project added.',
            'project_id' => (int) $pdo->lastInsertId(),
        ], 201);
    }

    if ($method === 'PUT') {
        $projectId = (int) ($input['project_id'] ?? 0);
        if ($projectId <= 0) {
            sendJson(['success' => false, 'error' => 'Invalid project ID.'], 400);
        }

        $ownStmt = $pdo->prepare(
            'SELECT p.project_id FROM projects p
             INNER JOIN resumes r ON p.resume_id = r.resume_id
             WHERE p.project_id = :project_id AND r.user_id = :user_id LIMIT 1'
        );
        $ownStmt->execute([':project_id' => $projectId, ':user_id' => $userId]);
        if (!$ownStmt->fetch()) {
            sendJson(['success' => false, 'error' => 'Project not found or access denied.'], 404);
        }

        $title = cleanText($input['project_title'] ?? '', 200);
        $description = cleanText($input['description'] ?? '', 4000);
        $technologies = cleanText($input['technologies'] ?? '', 1000);

        if ($title === '' || $description === '') {
            sendJson(['success' => false, 'error' => 'Project title and description are required.'], 422);
        }

        $updStmt = $pdo->prepare(
            'UPDATE projects
             SET project_title = :project_title, description = :description, technologies = :technologies
             WHERE project_id = :project_id'
        );
        $updStmt->execute([
            ':project_title' => $title,
            ':description' => $description,
            ':technologies' => $technologies !== '' ? $technologies : null,
            ':project_id' => $projectId,
        ]);

        sendJson(['success' => true, 'message' => 'Project updated.']);
    }

    // DELETE
    $projectId = (int) ($input['project_id'] ?? $_GET['project_id'] ?? 0);
    if ($projectId <= 0) {
        sendJson(['success' => false, 'error' => 'Invalid project ID.'], 400);
    }

    $delStmt = $pdo->prepare(
        'DELETE p FROM projects p
         INNER JOIN resumes r ON p.resume_id = r.resume_id
         WHERE p.project_id = :project_id AND r.user_id = :user_id'
    );
    $delStmt->execute([':project_id' => $projectId, ':user_id' => $userId]);

    if ($delStmt->rowCount() === 0) {
        sendJson(['success' => false, 'error' => 'Project not found or access denied.'], 404);
    }

    sendJson(['success' => true, 'message' => 'Project deleted.']);
} catch (PDOException $e) {
    error_log('Projects CRUD error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Failed to process project request.'], 500);
}
