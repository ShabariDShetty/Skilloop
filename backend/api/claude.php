<?php
/**
 * GET / POST /backend/api/claude.php
 * Official Anthropic Claude API integration via PHP cURL.
 * Supports: generate_summary, analyze_resume, recommend_skills, improve_project.
 */

require_once __DIR__ . '/../config/session.php';

initAppSession();
$method = requireMethod(['GET', 'POST']);
$userId = requireAuth();
$pdo = getDbConnection();

/**
 * Call Anthropic Messages API using PHP cURL and return decoded response text.
 */
function callClaudeApi(string $systemPrompt, string $userPrompt, int $maxTokens = 1600): string
{
    $apiKey = trim(getConfigValue('ANTHROPIC_API_KEY', ''));
    if ($apiKey === '' || $apiKey === 'your-anthropic-api-key-here') {
        sendJson([
            'success' => false,
            'error' => 'Anthropic Claude API key is not configured on the server. Add ANTHROPIC_API_KEY in backend/config/env.php or environment variables.',
        ], 503);
    }

    if (!function_exists('curl_init')) {
        sendJson([
            'success' => false,
            'error' => 'PHP cURL extension is not enabled on this server.',
        ], 500);
    }

    $model = trim(getConfigValue('CLAUDE_MODEL', 'claude-sonnet-4-20250514')) ?: 'claude-sonnet-4-20250514';

    $payload = [
        'model' => $model,
        'max_tokens' => $maxTokens,
        'temperature' => 0.3,
        'system' => $systemPrompt,
        'messages' => [
            [
                'role' => 'user',
                'content' => $userPrompt,
            ],
        ],
    ];

    $ch = curl_init('https://api.anthropic.com/v1/messages');
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 45,
        CURLOPT_CONNECTTIMEOUT => 10,
        CURLOPT_SSL_VERIFYPEER => true,
        CURLOPT_HTTPHEADER => [
            'Content-Type: application/json',
            'x-api-key: ' . $apiKey,
            'anthropic-version: 2023-06-01',
        ],
        CURLOPT_POSTFIELDS => json_encode($payload, JSON_UNESCAPED_UNICODE),
    ]);

    $responseBody = curl_exec($ch);
    $curlErrNo = curl_errno($ch);
    $curlError = curl_error($ch);
    $httpCode = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);

    if ($curlErrNo !== 0 || $responseBody === false) {
        error_log('Claude cURL error: ' . $curlError);
        sendJson([
            'success' => false,
            'error' => 'Unable to reach Anthropic Claude API. Please check internet connectivity and try again.',
        ], 502);
    }

    $decoded = json_decode($responseBody, true);
    if ($httpCode < 200 || $httpCode >= 300 || !is_array($decoded)) {
        $apiMsg = $decoded['error']['message'] ?? 'Unexpected response from Claude API.';
        error_log("Claude API HTTP {$httpCode}: {$apiMsg}");
        sendJson([
            'success' => false,
            'error' => 'Claude API returned an error: ' . cleanText($apiMsg, 220),
        ], 502);
    }

    $text = '';
    foreach ($decoded['content'] ?? [] as $block) {
        if (($block['type'] ?? '') === 'text') {
            $text .= (string) ($block['text'] ?? '');
        }
    }

    if (trim($text) === '') {
        sendJson(['success' => false, 'error' => 'Claude API returned an empty response.'], 502);
    }

    return $text;
}

/**
 * Parse a JSON object out of Claude's text output cleanly.
 */
function decodeClaudeJson(string $rawText): array
{
    $trimmed = trim($rawText);
    if (preg_match('/^```(?:json)?\s*(.*?)\s*```$/s', $trimmed, $matches)) {
        $trimmed = trim($matches[1]);
    }
    $parsed = json_decode($trimmed, true);
    if (is_array($parsed)) {
        return $parsed;
    }

    if (preg_match('/\{.*\}/s', $trimmed, $objMatch)) {
        $parsed = json_decode($objMatch[0], true);
        if (is_array($parsed)) {
            return $parsed;
        }
    }

    sendJson([
        'success' => false,
        'error' => 'Could not parse structured JSON from AI response. Please try again.',
    ], 502);
}

try {
    if ($method === 'GET') {
        $stmt = $pdo->prepare(
            'SELECT recommendation_id, target_role, recommended_skills, improvement_suggestions, created_at
             FROM ai_recommendations
             WHERE user_id = :user_id
             ORDER BY created_at DESC
             LIMIT 10'
        );
        $stmt->execute([':user_id' => $userId]);
        sendJson([
            'success' => true,
            'recommendations' => $stmt->fetchAll(),
        ]);
    }

    $input = readJsonInput();
    requireCsrfToken($input);

    $action = cleanText($input['action'] ?? '', 40);

    // ------------------------------------------------------------------------
    // ACTION 1: Generate Resume Professional Summary
    // ------------------------------------------------------------------------
    if ($action === 'generate_summary') {
        $targetRole = cleanText($input['target_role'] ?? '', 150);
        if ($targetRole === '') {
            sendJson(['success' => false, 'error' => 'Please enter a target job role before generating an AI summary.'], 422);
        }

        $contextData = [
            'target_role' => $targetRole,
            'career_objective' => cleanText($input['career_objective'] ?? '', 800),
            'education' => array_slice((array) ($input['education'] ?? []), 0, 4),
            'skills' => array_slice((array) ($input['skills'] ?? []), 0, 20),
            'projects' => array_slice((array) ($input['projects'] ?? []), 0, 5),
            'experience' => array_slice((array) ($input['experience'] ?? []), 0, 5),
        ];

        $encoded = json_encode($contextData, JSON_UNESCAPED_UNICODE);
        if (strlen((string) $encoded) > 12000) {
            sendJson(['success' => false, 'error' => 'Resume input is too large for summary generation.'], 422);
        }

        $systemPrompt = 'You are an expert career coach and ATS resume writer. Generate concise, truthful, professional resume summaries based ONLY on the user-provided facts. Never invent degrees, employers, metrics, or skills not present in the input. Respond strictly with valid JSON.';

        $userPrompt = "Based on the verified user details below, write a compelling 3-4 sentence professional summary and a 1-2 sentence career objective tailored to the target role.\n\nUser details JSON:\n{$encoded}\n\nReturn strictly valid JSON with keys:\n{\n  \"professional_summary\": \"...\",\n  \"career_objective\": \"...\"\n}";

        $raw = callClaudeApi($systemPrompt, $userPrompt, 700);
        $result = decodeClaudeJson($raw);

        sendJson([
            'success' => true,
            'ai_generated' => true,
            'action' => 'generate_summary',
            'data' => [
                'professional_summary' => cleanText($result['professional_summary'] ?? '', 2500),
                'career_objective' => cleanText($result['career_objective'] ?? '', 1200),
            ],
        ]);
    }

    // ------------------------------------------------------------------------
    // ACTION 2: Improve Project Description (without inventing achievements)
    // ------------------------------------------------------------------------
    if ($action === 'improve_project') {
        $title = cleanText($input['project_title'] ?? '', 200);
        $description = cleanText($input['description'] ?? '', 3000);
        $technologies = cleanText($input['technologies'] ?? '', 500);
        $targetRole = cleanText($input['target_role'] ?? '', 150);

        if ($title === '' || $description === '') {
            sendJson(['success' => false, 'error' => 'Project title and current description are required.'], 422);
        }

        $systemPrompt = 'You are a technical resume editor. Rewrite the user\'s project description to be clearer, stronger, and ATS-friendly using active verbs. CRITICAL: Do NOT invent numbers, user counts, percentages, or achievements that the user did not state. Respond strictly with valid JSON.';

        $userPrompt = "Improve the wording of this project description for a resume" . ($targetRole !== '' ? " targeting '{$targetRole}'" : '') . ".\n\nProject Title: {$title}\nTechnologies: {$technologies}\nCurrent Description:\n{$description}\n\nReturn strictly valid JSON:\n{\n  \"improved_description\": \"...\",\n  \"notes\": \"Brief note on what was clarified\"\n}";

        $raw = callClaudeApi($systemPrompt, $userPrompt, 700);
        $result = decodeClaudeJson($raw);

        sendJson([
            'success' => true,
            'ai_generated' => true,
            'action' => 'improve_project',
            'data' => [
                'improved_description' => cleanText($result['improved_description'] ?? '', 3500),
                'notes' => cleanText($result['notes'] ?? '', 600),
            ],
        ]);
    }

    // ------------------------------------------------------------------------
    // ACTION 3: Analyze Uploaded Resume Text
    // ------------------------------------------------------------------------
    if ($action === 'analyze_resume') {
        $uploadId = (int) ($input['upload_id'] ?? 0);
        $targetRole = cleanText($input['target_role'] ?? '', 150);

        if ($uploadId <= 0) {
            sendJson(['success' => false, 'error' => 'A valid uploaded resume is required for analysis.'], 422);
        }
        if ($targetRole === '') {
            sendJson(['success' => false, 'error' => 'Please specify your target job role.'], 422);
        }

        $upStmt = $pdo->prepare(
            'SELECT upload_id, original_filename, extracted_text
             FROM uploaded_resumes
             WHERE upload_id = :upload_id AND user_id = :user_id
             LIMIT 1'
        );
        $upStmt->execute([':upload_id' => $uploadId, ':user_id' => $userId]);
        $uploadRow = $upStmt->fetch();

        if (!$uploadRow || trim((string) $uploadRow['extracted_text']) === '') {
            sendJson(['success' => false, 'error' => 'Uploaded resume text not found or access denied.'], 404);
        }

        $resumeText = cleanText($uploadRow['extracted_text'], 16000);

        $systemPrompt = 'You are an expert technical recruiter and resume reviewer. Analyze the extracted resume text against the target job role. Base all feedback strictly on the actual text provided. Clearly distinguish suggestions from facts. Respond strictly with valid JSON.';

        $userPrompt = "Analyze this resume for the target role: \"{$targetRole}\".\n\nExtracted Resume Text:\n\"\"\"\n{$resumeText}\n\"\"\"\n\nReturn strictly valid JSON with this exact schema:\n{\n  \"overall_assessment\": \"2-3 sentence honest summary\",\n  \"strengths\": [\"...\"],\n  \"improvement_suggestions\": [\"...\"],\n  \"summary_suggestions\": \"Specific suggestion for improving the professional summary\",\n  \"project_description_suggestions\": [\n    {\"project\": \"Project name or area\", \"suggestion\": \"Actionable improvement without fabricating metrics\"}\n  ],\n  \"formatting_recommendations\": [\"...\"],\n  \"missing_skills\": [\n    {\"skill_name\": \"...\", \"category\": \"Technical|Frontend|Backend|Database|Cloud|Tools|Soft Skills\", \"reason\": \"Why it matters for this role\"}\n  ],\n  \"recommended_skills\": [\n    {\"skill_name\": \"...\", \"category\": \"Technical|Frontend|Backend|Database|Cloud|Tools|Soft Skills\", \"priority\": \"High|Medium\", \"reason\": \"How it strengthens the candidate profile\"}\n  ]\n}";

        $raw = callClaudeApi($systemPrompt, $userPrompt, 2000);
        $analysis = decodeClaudeJson($raw);

        // Save summary in ai_recommendations
        $skillNames = [];
        foreach (array_merge((array) ($analysis['missing_skills'] ?? []), (array) ($analysis['recommended_skills'] ?? [])) as $sk) {
            if (!empty($sk['skill_name'])) {
                $skillNames[] = cleanText($sk['skill_name'], 100);
            }
        }
        $skillNames = array_values(array_unique($skillNames));

        $suggestionSummary = trim(
            ($analysis['overall_assessment'] ?? '') . "\n\n" .
            implode("\n- ", array_merge(['Key Suggestions:'], (array) ($analysis['improvement_suggestions'] ?? [])))
        );

        $saveStmt = $pdo->prepare(
            'INSERT INTO ai_recommendations (user_id, target_role, recommended_skills, improvement_suggestions)
             VALUES (:user_id, :target_role, :recommended_skills, :improvement_suggestions)'
        );
        $saveStmt->execute([
            ':user_id' => $userId,
            ':target_role' => $targetRole,
            ':recommended_skills' => json_encode($skillNames, JSON_UNESCAPED_UNICODE),
            ':improvement_suggestions' => cleanText($suggestionSummary, 10000),
        ]);

        sendJson([
            'success' => true,
            'ai_generated' => true,
            'action' => 'analyze_resume',
            'recommendation_id' => (int) $pdo->lastInsertId(),
            'original_filename' => $uploadRow['original_filename'],
            'target_role' => $targetRole,
            'analysis' => $analysis,
        ]);
    }

    // ------------------------------------------------------------------------
    // ACTION 4: Skill Gap Analyzer & Recommendations
    // ------------------------------------------------------------------------
    if ($action === 'recommend_skills') {
        $targetRole = cleanText($input['target_role'] ?? '', 150);
        if ($targetRole === '') {
            sendJson(['success' => false, 'error' => 'Please enter a desired target job role.'], 422);
        }

        $skillsStmt = $pdo->prepare(
            'SELECT skill_name, category, proficiency FROM skills WHERE user_id = :user_id ORDER BY skill_name ASC'
        );
        $skillsStmt->execute([':user_id' => $userId]);
        $existingSkills = $skillsStmt->fetchAll();

        $existingJson = json_encode($existingSkills, JSON_UNESCAPED_UNICODE);

        $systemPrompt = 'You are a career skills advisor. Compare a candidate\'s existing saved skills with industry expectations for their target job role. Recommend practical technical and soft skills with clear explanations of why each skill is valuable. Respond strictly with valid JSON.';

        $userPrompt = "Target Job Role: \"{$targetRole}\"\nExisting Candidate Skills JSON: {$existingJson}\n\nReturn strictly valid JSON with this exact schema:\n{\n  \"role_overview\": \"Brief overview of core competencies expected for {$targetRole}\",\n  \"matching_skills\": [\"Existing skills that fit well\"],\n  \"missing_skills\": [\n    {\"skill_name\": \"...\", \"category\": \"Technical|Frontend|Backend|Database|Cloud|Tools|Soft Skills\", \"priority\": \"High|Medium\", \"reason\": \"Why this gap matters\"}\n  ],\n  \"recommended_skills\": [\n    {\"skill_name\": \"...\", \"category\": \"Technical|Frontend|Backend|Database|Cloud|Tools|Soft Skills\", \"proficiency_target\": \"Intermediate|Advanced\", \"reason\": \"Why this skill is useful for {$targetRole}\", \"learning_tip\": \"Practical next step to learn or demonstrate it\"}\n  ],\n  \"soft_skills\": [\n    {\"skill_name\": \"...\", \"reason\": \"Why this soft skill helps in {$targetRole}\"}\n  ]\n}";

        $raw = callClaudeApi($systemPrompt, $userPrompt, 1800);
        $rec = decodeClaudeJson($raw);

        $recSkillNames = [];
        foreach (array_merge((array) ($rec['missing_skills'] ?? []), (array) ($rec['recommended_skills'] ?? [])) as $sk) {
            if (!empty($sk['skill_name'])) {
                $recSkillNames[] = cleanText($sk['skill_name'], 100);
            }
        }
        $recSkillNames = array_values(array_unique($recSkillNames));

        $saveStmt = $pdo->prepare(
            'INSERT INTO ai_recommendations (user_id, target_role, recommended_skills, improvement_suggestions)
             VALUES (:user_id, :target_role, :recommended_skills, :improvement_suggestions)'
        );
        $saveStmt->execute([
            ':user_id' => $userId,
            ':target_role' => $targetRole,
            ':recommended_skills' => json_encode($recSkillNames, JSON_UNESCAPED_UNICODE),
            ':improvement_suggestions' => cleanText($rec['role_overview'] ?? '', 10000),
        ]);

        sendJson([
            'success' => true,
            'ai_generated' => true,
            'action' => 'recommend_skills',
            'recommendation_id' => (int) $pdo->lastInsertId(),
            'target_role' => $targetRole,
            'existing_skills' => $existingSkills,
            'recommendations' => $rec,
        ]);
    }

    sendJson(['success' => false, 'error' => 'Unsupported AI action requested.'], 422);
} catch (PDOException $e) {
    error_log('Claude endpoint DB error: ' . $e->getMessage());
    sendJson(['success' => false, 'error' => 'Database error while processing AI recommendation.'], 500);
}
