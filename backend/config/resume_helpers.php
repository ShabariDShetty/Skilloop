<?php
/**
 * Skill Loop - Shared Resume Helpers
 *
 * Centralizes ownership verification, validation, and relational synchronization
 * for resumes, education, skills, projects, and experience records.
 */

if (basename($_SERVER['SCRIPT_FILENAME'] ?? '') === 'resume_helpers.php') {
    http_response_code(403);
    exit('Direct access forbidden.');
}

/**
 * Verify that the given resume belongs to the authenticated user.
 */
function assertResumeOwnership(PDO $pdo, int $resumeId, int $userId): array
{
    if ($resumeId <= 0) {
        sendJson(['success' => false, 'error' => 'Invalid resume ID.'], 400);
    }

    $stmt = $pdo->prepare(
        'SELECT resume_id, user_id, resume_title, full_name, email, phone, location,
                linkedin_url, portfolio_url, target_role, career_objective, professional_summary,
                created_at, updated_at
         FROM resumes
         WHERE resume_id = :resume_id AND user_id = :user_id
         LIMIT 1'
    );
    $stmt->execute([
        ':resume_id' => $resumeId,
        ':user_id' => $userId,
    ]);

    $resume = $stmt->fetch();
    if (!$resume) {
        sendJson(['success' => false, 'error' => 'Resume not found or access denied.'], 404);
    }

    return $resume;
}

/**
 * Validate and normalize a 4-digit year (returns null if blank, false if invalid).
 */
function parseOptionalYear($value)
{
    $raw = trim((string) ($value ?? ''));
    if ($raw === '') {
        return null;
    }
    if (!preg_match('/^\d{4}$/', $raw)) {
        return false;
    }
    $yr = (int) $raw;
    if ($yr < 1950 || $yr > 2040) {
        return false;
    }
    return $yr;
}

/**
 * Validate core resume fields from JSON payload.
 */
function extractResumePayload(array $input): array
{
    $resumeTitle = cleanText($input['resume_title'] ?? '', 150);
    $fullName = cleanText($input['full_name'] ?? '', 100);
    $email = strtolower(cleanText($input['email'] ?? '', 150));
    $phone = cleanText($input['phone'] ?? '', 30);
    $location = cleanText($input['location'] ?? '', 120);
    $linkedin = validateOptionalUrl($input['linkedin_url'] ?? '', 255);
    $portfolio = validateOptionalUrl($input['portfolio_url'] ?? '', 255);
    $targetRole = cleanText($input['target_role'] ?? '', 150);
    $careerObjective = cleanText($input['career_objective'] ?? '', 3000);
    $professionalSummary = cleanText($input['professional_summary'] ?? '', 5000);

    if ($resumeTitle === '') {
        $resumeTitle = $targetRole !== '' ? ($targetRole . ' Resume') : 'My Resume';
    }
    if ($fullName === '') {
        sendJson(['success' => false, 'error' => 'Full name is required in Personal Information.'], 422);
    }
    if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        sendJson(['success' => false, 'error' => 'A valid email address is required in Personal Information.'], 422);
    }
    if ($targetRole === '') {
        sendJson(['success' => false, 'error' => 'Target job role is required in Career Information.'], 422);
    }
    if ($linkedin === null) {
        sendJson(['success' => false, 'error' => 'Please enter a valid LinkedIn URL.'], 422);
    }
    if ($portfolio === null) {
        sendJson(['success' => false, 'error' => 'Please enter a valid Portfolio URL.'], 422);
    }

    return [
        'resume_title' => $resumeTitle,
        'full_name' => $fullName,
        'email' => $email,
        'phone' => $phone !== '' ? $phone : null,
        'location' => $location !== '' ? $location : null,
        'linkedin_url' => $linkedin !== '' ? $linkedin : null,
        'portfolio_url' => $portfolio !== '' ? $portfolio : null,
        'target_role' => $targetRole,
        'career_objective' => $careerObjective !== '' ? $careerObjective : null,
        'professional_summary' => $professionalSummary !== '' ? $professionalSummary : null,
    ];
}

/**
 * Sync education rows for a resume inside an active transaction.
 */
function syncResumeEducation(PDO $pdo, int $resumeId, array $items): void
{
    $delStmt = $pdo->prepare('DELETE FROM education WHERE resume_id = :resume_id');
    $delStmt->execute([':resume_id' => $resumeId]);

    $insStmt = $pdo->prepare(
        'INSERT INTO education (resume_id, institution, degree, field_of_study, start_year, graduation_year, grade)
         VALUES (:resume_id, :institution, :degree, :field_of_study, :start_year, :graduation_year, :grade)'
    );

    foreach ($items as $item) {
        if (!is_array($item)) {
            continue;
        }
        $institution = cleanText($item['institution'] ?? '', 200);
        $degree = cleanText($item['degree'] ?? '', 150);
        $field = cleanText($item['field_of_study'] ?? '', 150);
        if ($institution === '' && $degree === '' && $field === '') {
            continue;
        }
        if ($institution === '' || $degree === '' || $field === '') {
            throw new InvalidArgumentException('Each education entry requires institution, degree, and field of study.');
        }

        $startYear = parseOptionalYear($item['start_year'] ?? null);
        $gradYear = parseOptionalYear($item['graduation_year'] ?? null);
        if ($startYear === false || $gradYear === false) {
            throw new InvalidArgumentException('Education years must be valid 4-digit years (1950-2040).');
        }
        $grade = cleanText($item['grade'] ?? '', 30);

        $insStmt->execute([
            ':resume_id' => $resumeId,
            ':institution' => $institution,
            ':degree' => $degree,
            ':field_of_study' => $field,
            ':start_year' => $startYear,
            ':graduation_year' => $gradYear,
            ':grade' => $grade !== '' ? $grade : null,
        ]);
    }
}

/**
 * Upsert user skills and link them to the resume via resume_skills inside an active transaction.
 */
function syncResumeSkills(PDO $pdo, int $userId, int $resumeId, array $items): void
{
    $delStmt = $pdo->prepare('DELETE FROM resume_skills WHERE resume_id = :resume_id');
    $delStmt->execute([':resume_id' => $resumeId]);

    $findStmt = $pdo->prepare(
        'SELECT skill_id FROM skills WHERE user_id = :user_id AND skill_name = :skill_name LIMIT 1'
    );
    $insertSkillStmt = $pdo->prepare(
        'INSERT INTO skills (user_id, skill_name, category, proficiency)
         VALUES (:user_id, :skill_name, :category, :proficiency)'
    );
    $updateSkillStmt = $pdo->prepare(
        'UPDATE skills SET category = :category, proficiency = :proficiency
         WHERE skill_id = :skill_id AND user_id = :user_id'
    );
    $linkStmt = $pdo->prepare(
        'INSERT IGNORE INTO resume_skills (resume_id, skill_id) VALUES (:resume_id, :skill_id)'
    );

    foreach ($items as $item) {
        if (!is_array($item)) {
            continue;
        }
        $skillName = cleanText($item['skill_name'] ?? '', 100);
        if ($skillName === '') {
            continue;
        }
        $category = cleanText($item['category'] ?? 'Technical', 100) ?: 'Technical';
        $proficiency = cleanText($item['proficiency'] ?? 'Intermediate', 50) ?: 'Intermediate';

        $findStmt->execute([':user_id' => $userId, ':skill_name' => $skillName]);
        $existing = $findStmt->fetch();

        if ($existing) {
            $skillId = (int) $existing['skill_id'];
            $updateSkillStmt->execute([
                ':category' => $category,
                ':proficiency' => $proficiency,
                ':skill_id' => $skillId,
                ':user_id' => $userId,
            ]);
        } else {
            $insertSkillStmt->execute([
                ':user_id' => $userId,
                ':skill_name' => $skillName,
                ':category' => $category,
                ':proficiency' => $proficiency,
            ]);
            $skillId = (int) $pdo->lastInsertId();
        }

        $linkStmt->execute([
            ':resume_id' => $resumeId,
            ':skill_id' => $skillId,
        ]);
    }
}

/**
 * Sync project rows for a resume inside an active transaction.
 */
function syncResumeProjects(PDO $pdo, int $resumeId, array $items): void
{
    $delStmt = $pdo->prepare('DELETE FROM projects WHERE resume_id = :resume_id');
    $delStmt->execute([':resume_id' => $resumeId]);

    $insStmt = $pdo->prepare(
        'INSERT INTO projects (resume_id, project_title, description, technologies)
         VALUES (:resume_id, :project_title, :description, :technologies)'
    );

    foreach ($items as $item) {
        if (!is_array($item)) {
            continue;
        }
        $title = cleanText($item['project_title'] ?? '', 200);
        $description = cleanText($item['description'] ?? '', 4000);
        $technologies = cleanText($item['technologies'] ?? '', 1000);

        if ($title === '' && $description === '' && $technologies === '') {
            continue;
        }
        if ($title === '' || $description === '') {
            throw new InvalidArgumentException('Each project entry requires a project title and description.');
        }

        $insStmt->execute([
            ':resume_id' => $resumeId,
            ':project_title' => $title,
            ':description' => $description,
            ':technologies' => $technologies !== '' ? $technologies : null,
        ]);
    }
}

/**
 * Sync experience rows for a resume inside an active transaction.
 */
function syncResumeExperience(PDO $pdo, int $resumeId, array $items): void
{
    $delStmt = $pdo->prepare('DELETE FROM experience WHERE resume_id = :resume_id');
    $delStmt->execute([':resume_id' => $resumeId]);

    $insStmt = $pdo->prepare(
        'INSERT INTO experience (resume_id, company_name, job_title, duration, description)
         VALUES (:resume_id, :company_name, :job_title, :duration, :description)'
    );

    foreach ($items as $item) {
        if (!is_array($item)) {
            continue;
        }
        $company = cleanText($item['company_name'] ?? '', 200);
        $jobTitle = cleanText($item['job_title'] ?? '', 150);
        $duration = cleanText($item['duration'] ?? '', 100);
        $description = cleanText($item['description'] ?? '', 4000);

        if ($company === '' && $jobTitle === '' && $duration === '' && $description === '') {
            continue;
        }
        if ($company === '' || $jobTitle === '' || $duration === '') {
            throw new InvalidArgumentException('Each experience entry requires company name, job title, and duration.');
        }

        $insStmt->execute([
            ':resume_id' => $resumeId,
            ':company_name' => $company,
            ':job_title' => $jobTitle,
            ':duration' => $duration,
            ':description' => $description !== '' ? $description : null,
        ]);
    }
}

/**
 * Fetch complete resume with all child sections.
 */
function fetchCompleteResume(PDO $pdo, int $resumeId, int $userId): array
{
    $resume = assertResumeOwnership($pdo, $resumeId, $userId);

    $eduStmt = $pdo->prepare(
        'SELECT education_id, resume_id, institution, degree, field_of_study, start_year, graduation_year, grade
         FROM education WHERE resume_id = :resume_id ORDER BY graduation_year DESC, education_id ASC'
    );
    $eduStmt->execute([':resume_id' => $resumeId]);

    $skillsStmt = $pdo->prepare(
        'SELECT s.skill_id, s.skill_name, s.category, s.proficiency
         FROM resume_skills rs
         INNER JOIN skills s ON rs.skill_id = s.skill_id
         WHERE rs.resume_id = :resume_id AND s.user_id = :user_id
         ORDER BY s.category ASC, s.skill_name ASC'
    );
    $skillsStmt->execute([':resume_id' => $resumeId, ':user_id' => $userId]);

    $projStmt = $pdo->prepare(
        'SELECT project_id, resume_id, project_title, description, technologies
         FROM projects WHERE resume_id = :resume_id ORDER BY project_id ASC'
    );
    $projStmt->execute([':resume_id' => $resumeId]);

    $expStmt = $pdo->prepare(
        'SELECT experience_id, resume_id, company_name, job_title, duration, description
         FROM experience WHERE resume_id = :resume_id ORDER BY experience_id ASC'
    );
    $expStmt->execute([':resume_id' => $resumeId]);

    $resume['education'] = $eduStmt->fetchAll();
    $resume['skills'] = $skillsStmt->fetchAll();
    $resume['projects'] = $projStmt->fetchAll();
    $resume['experience'] = $expStmt->fetchAll();

    return $resume;
}
