<?php
/**
 * GET / POST / PUT / DELETE /backend/api/education.php
 * Full CRUD for education records belonging to a user's resume.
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
            'SELECT education_id, resume_id, institution, degree, field_of_study, start_year, graduation_year, grade
             FROM education WHERE resume_id = :resume_id ORDER BY graduation_year DESC, education_id ASC'
        );
        $stmt->execute([':resume_id' => $resumeId]);

        sendJson(['success' => true, 'education' => $stmt->fetchAll()]);
    }

    $input = readJsonInput();
    requireCsrfToken($input);

    if ($method === 'POST') {
        $resumeId = (int) ($input['resume_id'] ?? 0);
        assertResumeOwnership($pdo, $resumeId, $userId);

        $institution = cleanText($input['institution'] ?? '', 200);
        $degree = cleanText($input['degree'] ?? '', 150);
        $field = cleanText($input['field_of_study'] ?? '', 150);
        $startYear = parseOptionalYear($input['start_year'] ?? null);
        $gradYear = parseOptionalYear($input['graduation_year'] ?? null);
        $grade = cleanText($input['grade'] ?? '', 30);

        if ($institution === '' || $degree === '' || $field === '') {
            sendJson(['success' => false, 'error' => 'Institution, degree, and field of study are required.'], 422);
        }
        if ($startYear === false || $gradYear === false) {
            sendJson(['success' => false, 'error' => 'Years must be valid 4-digit years (1950-2040).'], 422);
        }

        $stmt = $pdo->prepare(
            'INSERT INTO education (resume_id, institution, degree, field_of_study, start_year, graduation_year, grade)
             VALUES (:resume_id, :institution, :degree, :field_of_study, :start_year, :graduation_year, :grade)'
        );
        $stmt->execute([
            ':resume_id' => $resumeId,
            ':institution' => $institution,
            ':degree' => $degree,
            ':field_of_study' => $field,
            ':start_year' => $startYear,
            ':graduation_year' => $gradYear,
            ':grade' => $grade !== '' ? $grade : null,
        ]);

        sendJson([
            'success' => true,
            'message' => 'Education record added.',
            'education_id' => (int) $pdo->lastInsertId(),
        ], 201);
    }

    if ($method === 'PUT') {
        $educationId = (int) ($input['education_id'] ?? 0);
        if ($educationId <= 0) {
            sendJson(['success' => false, 'error' => 'Invalid education ID.'], 400);
        }

        $ownStmt = $pdo->prepare(
            'SELECT e.education_id FROM education e
             INNER JOIN resumes r ON e.resume_id = r.resume_id
             WHERE e.education_id = :education_id AND r.user_id = :user_id LIMIT 1'
        );
        $ownStmt->execute([':education_id' => $educationId, ':user_id' => $userId]);
        if (!$ownStmt->fetch()) {
            sendJson(['success' => false, 'error' => 'Education record not found or access denied.'], 404);
        }

        $institution = cleanText($input['institution'] ?? '', 200);
        $degree = cleanText($input['degree'] ?? '', 150);
        $field = cleanText($input['field_of_study'] ?? '', 150);
        $startYear = parseOptionalYear($input['start_year'] ?? null);
        $gradYear = parseOptionalYear($input['graduation_year'] ?? null);
        $grade = cleanText($input['grade'] ?? '', 30);

        if ($institution === '' || $degree === '' || $field === '') {
            sendJson(['success' => false, 'error' => 'Institution, degree, and field of study are required.'], 422);
        }
        if ($startYear === false || $gradYear === false) {
            sendJson(['success' => false, 'error' => 'Years must be valid 4-digit years (1950-2040).'], 422);
        }

        $updStmt = $pdo->prepare(
            'UPDATE education
             SET institution = :institution, degree = :degree, field_of_study = :field_of_study,
                 start_year = :start_year, graduation_year = :graduation_year, grade = :grade
             WHERE education_id = :education_id'
        );
        $updStmt->execute([
            ':institution' => $institution,
            ':degree' => $degree,
            ':field_of_study' => $field,
            ':start_year' => $startYear,
            ':graduation_year' => $gradYear,
            ':grade' => $grade !== '' ? $grade : null,
            ':education_id' => $educationId,
        ]);

        sendJson(['success' => true, 'message' => 'Education record updated.']);
    }

    // DELETE
    $educationId = (int) ($input['education_id'] ?? $_GET['education_id'] ?? 0);
    if ($educationId <= 0) {
        sendJson(['success' => false, 'error' => 'Invalid education ID.'], 400);
    }

    $delStmt = $pdo->prepare(
        'DELETE e FROM education e
         INNER JOIN resumes r ON e.resume_id = r.resume_id
         WHERE e.education_id = :education_id AND r.user_id = :user_id'
    );
    $delStmt->execute([':education_id' => $educationId, ':user_id' => $userId]);

    if ($delStmt->rowCount() === 0) {
        sendJson(['success' => false, 'error' => 'Education record not found or access denied.'], 404);
    }

    sendJson(['success' => true, 'message' => 'Education record deleted.']);
} catch (PDOException $e) {
    error_log('Education CRUD error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Failed to process education request.'], 500);
}
