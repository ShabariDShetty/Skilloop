<?php
/**
 * GET / POST / PUT / DELETE /backend/api/skills.php
 * Full CRUD for user skills (and optional linking to a resume via resume_skills).
 */

require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../config/resume_helpers.php';

initAppSession();
$method = requireMethod(['GET', 'POST', 'PUT', 'DELETE']);
$userId = requireAuth();
$pdo = getDbConnection();

$allowedProficiencies = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];

try {
    if ($method === 'GET') {
        $resumeId = (int) ($_GET['resume_id'] ?? 0);
        if ($resumeId > 0) {
            assertResumeOwnership($pdo, $resumeId, $userId);
            $stmt = $pdo->prepare(
                'SELECT s.skill_id, s.skill_name, s.category, s.proficiency
                 FROM resume_skills rs
                 INNER JOIN skills s ON rs.skill_id = s.skill_id
                 WHERE rs.resume_id = :resume_id AND s.user_id = :user_id
                 ORDER BY s.category ASC, s.skill_name ASC'
            );
            $stmt->execute([':resume_id' => $resumeId, ':user_id' => $userId]);
        } else {
            $stmt = $pdo->prepare(
                'SELECT skill_id, skill_name, category, proficiency
                 FROM skills
                 WHERE user_id = :user_id
                 ORDER BY category ASC, skill_name ASC'
            );
            $stmt->execute([':user_id' => $userId]);
        }

        sendJson(['success' => true, 'skills' => $stmt->fetchAll()]);
    }

    $input = readJsonInput();
    requireCsrfToken($input);

    if ($method === 'POST') {
        $skillName = cleanText($input['skill_name'] ?? '', 100);
        $category = cleanText($input['category'] ?? 'Technical', 100) ?: 'Technical';
        $proficiency = cleanText($input['proficiency'] ?? 'Intermediate', 50) ?: 'Intermediate';
        $resumeId = (int) ($input['resume_id'] ?? 0);

        if ($skillName === '') {
            sendJson(['success' => false, 'error' => 'Skill name is required.'], 422);
        }
        if (!in_array($proficiency, $allowedProficiencies, true)) {
            $proficiency = 'Intermediate';
        }
        if ($resumeId > 0) {
            assertResumeOwnership($pdo, $resumeId, $userId);
        }

        // Check if user already has this skill (case-insensitive)
        $findStmt = $pdo->prepare(
            'SELECT skill_id FROM skills WHERE user_id = :user_id AND LOWER(skill_name) = LOWER(:skill_name) LIMIT 1'
        );
        $findStmt->execute([':user_id' => $userId, ':skill_name' => $skillName]);
        $existing = $findStmt->fetch();

        if ($existing) {
            $skillId = (int) $existing['skill_id'];
            $updStmt = $pdo->prepare(
                'UPDATE skills SET category = :category, proficiency = :proficiency
                 WHERE skill_id = :skill_id AND user_id = :user_id'
            );
            $updStmt->execute([
                ':category' => $category,
                ':proficiency' => $proficiency,
                ':skill_id' => $skillId,
                ':user_id' => $userId,
            ]);
            $message = 'Skill already in your profile — updated category and proficiency.';
            $status = 200;
        } else {
            $insStmt = $pdo->prepare(
                'INSERT INTO skills (user_id, skill_name, category, proficiency)
                 VALUES (:user_id, :skill_name, :category, :proficiency)'
            );
            $insStmt->execute([
                ':user_id' => $userId,
                ':skill_name' => $skillName,
                ':category' => $category,
                ':proficiency' => $proficiency,
            ]);
            $skillId = (int) $pdo->lastInsertId();
            $message = 'Skill added to your profile.';
            $status = 201;
        }

        if ($resumeId > 0) {
            $linkStmt = $pdo->prepare(
                'INSERT IGNORE INTO resume_skills (resume_id, skill_id) VALUES (:resume_id, :skill_id)'
            );
            $linkStmt->execute([':resume_id' => $resumeId, ':skill_id' => $skillId]);
        }

        sendJson([
            'success' => true,
            'message' => $message,
            'skill' => [
                'skill_id' => $skillId,
                'skill_name' => $skillName,
                'category' => $category,
                'proficiency' => $proficiency,
            ],
        ], $status);
    }

    if ($method === 'PUT') {
        $skillId = (int) ($input['skill_id'] ?? 0);
        $skillName = cleanText($input['skill_name'] ?? '', 100);
        $category = cleanText($input['category'] ?? 'Technical', 100) ?: 'Technical';
        $proficiency = cleanText($input['proficiency'] ?? 'Intermediate', 50) ?: 'Intermediate';

        if ($skillId <= 0) {
            sendJson(['success' => false, 'error' => 'Invalid skill ID.'], 400);
        }
        if ($skillName === '') {
            sendJson(['success' => false, 'error' => 'Skill name is required.'], 422);
        }
        if (!in_array($proficiency, $allowedProficiencies, true)) {
            $proficiency = 'Intermediate';
        }

        $ownStmt = $pdo->prepare('SELECT skill_id FROM skills WHERE skill_id = :skill_id AND user_id = :user_id LIMIT 1');
        $ownStmt->execute([':skill_id' => $skillId, ':user_id' => $userId]);
        if (!$ownStmt->fetch()) {
            sendJson(['success' => false, 'error' => 'Skill not found or access denied.'], 404);
        }

        $dupStmt = $pdo->prepare(
            'SELECT skill_id FROM skills WHERE user_id = :user_id AND LOWER(skill_name) = LOWER(:skill_name) AND skill_id <> :skill_id LIMIT 1'
        );
        $dupStmt->execute([':user_id' => $userId, ':skill_name' => $skillName, ':skill_id' => $skillId]);
        if ($dupStmt->fetch()) {
            sendJson(['success' => false, 'error' => 'You already have another skill with that name.'], 409);
        }

        $updStmt = $pdo->prepare(
            'UPDATE skills
             SET skill_name = :skill_name, category = :category, proficiency = :proficiency
             WHERE skill_id = :skill_id AND user_id = :user_id'
        );
        $updStmt->execute([
            ':skill_name' => $skillName,
            ':category' => $category,
            ':proficiency' => $proficiency,
            ':skill_id' => $skillId,
            ':user_id' => $userId,
        ]);

        sendJson(['success' => true, 'message' => 'Skill updated successfully.']);
    }

    // DELETE
    $skillId = (int) ($input['skill_id'] ?? $_GET['skill_id'] ?? 0);
    if ($skillId <= 0) {
        sendJson(['success' => false, 'error' => 'Invalid skill ID.'], 400);
    }

    $delStmt = $pdo->prepare('DELETE FROM skills WHERE skill_id = :skill_id AND user_id = :user_id');
    $delStmt->execute([':skill_id' => $skillId, ':user_id' => $userId]);

    if ($delStmt->rowCount() === 0) {
        sendJson(['success' => false, 'error' => 'Skill not found or access denied.'], 404);
    }

    sendJson(['success' => true, 'message' => 'Skill deleted successfully.']);
} catch (PDOException $e) {
    error_log('Skills CRUD error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Failed to process skills request.'], 500);
}
