'use strict';

const { pool } = require('../config/db');
const { isClaudeConfigured, callClaudeApi, decodeClaudeJson } = require('../services/claudeService');
const {
    generateLocalSkillRecommendations,
    generateLocalResumeAnalysis,
    generateLocalSummary,
    improveLocalProject,
} = require('../services/localAdvisorService');
const { cleanText } = require('../utils/validators');
const { sendSuccess, sendError } = require('../utils/response');

async function getRecommendations(req, res, next) {
    try {
        const [recommendations] = await pool.execute(
            `SELECT recommendation_id, target_role, recommended_skills, improvement_suggestions, created_at
             FROM ai_recommendations
             WHERE user_id = ?
             ORDER BY created_at DESC
             LIMIT 10`,
            [req.user.user_id]
        );

        return sendSuccess(res, { recommendations });
    } catch (err) {
        return next(err);
    }
}

async function handleClaudeAction(req, res, next) {
    try {
        const userId = req.user.user_id;
        const action = cleanText(req.body.action, 40);
        const useClaude = isClaudeConfigured();

        if (action === 'generate_summary') {
            const targetRole = cleanText(req.body.target_role, 150);
            if (!targetRole) {
                return sendError(res, 'Please enter a target job role before generating a summary.', 422);
            }

            const contextData = {
                target_role: targetRole,
                career_objective: cleanText(req.body.career_objective, 800),
                education: Array.isArray(req.body.education) ? req.body.education.slice(0, 4) : [],
                skills: Array.isArray(req.body.skills) ? req.body.skills.slice(0, 20) : [],
                projects: Array.isArray(req.body.projects) ? req.body.projects.slice(0, 5) : [],
                experience: Array.isArray(req.body.experience) ? req.body.experience.slice(0, 5) : [],
            };

            if (!useClaude) {
                return sendSuccess(res, {
                    ai_generated: false,
                    provider: 'built_in_analyzer',
                    action: 'generate_summary',
                    data: generateLocalSummary(contextData),
                });
            }

            const encoded = JSON.stringify(contextData);
            if (encoded.length > 12000) {
                return sendError(res, 'Resume input is too large for summary generation.', 422);
            }

            const systemPrompt =
                'You are an expert career coach and ATS resume writer. Generate concise, truthful, professional resume summaries based ONLY on the user-provided facts. Never invent degrees, employers, metrics, or skills not present in the input. Respond strictly with valid JSON.';
            const userPrompt = `Based on the verified user details below, write a compelling 3-4 sentence professional summary and a 1-2 sentence career objective tailored to the target role.\n\nUser details JSON:\n${encoded}\n\nReturn strictly valid JSON with keys:\n{\n  "professional_summary": "...",\n  "career_objective": "..."\n}`;

            const raw = await callClaudeApi(systemPrompt, userPrompt, 700);
            const result = decodeClaudeJson(raw);

            return sendSuccess(res, {
                ai_generated: true,
                provider: 'claude_ai',
                action: 'generate_summary',
                data: {
                    professional_summary: cleanText(result.professional_summary, 2500),
                    career_objective: cleanText(result.career_objective, 1200),
                },
            });
        }

        if (action === 'improve_project') {
            const title = cleanText(req.body.project_title, 200);
            const description = cleanText(req.body.description, 3000);
            const technologies = cleanText(req.body.technologies, 500);
            const targetRole = cleanText(req.body.target_role, 150);

            if (!title || !description) {
                return sendError(res, 'Project title and current description are required.', 422);
            }

            if (!useClaude) {
                return sendSuccess(res, {
                    ai_generated: false,
                    provider: 'built_in_analyzer',
                    action: 'improve_project',
                    data: improveLocalProject({
                        project_title: title,
                        description,
                        technologies,
                        target_role: targetRole,
                    }),
                });
            }

            const systemPrompt =
                "You are a technical resume editor. Rewrite the user's project description to be clearer, stronger, and ATS-friendly using active verbs. CRITICAL: Do NOT invent numbers, user counts, percentages, or achievements that the user did not state. Respond strictly with valid JSON.";
            const userPrompt = `Improve the wording of this project description for a resume${targetRole ? ` targeting '${targetRole}'` : ''}.\n\nProject Title: ${title}\nTechnologies: ${technologies}\nCurrent Description:\n${description}\n\nReturn strictly valid JSON:\n{\n  "improved_description": "...",\n  "notes": "Brief note on what was clarified"\n}`;

            const raw = await callClaudeApi(systemPrompt, userPrompt, 700);
            const result = decodeClaudeJson(raw);

            return sendSuccess(res, {
                ai_generated: true,
                provider: 'claude_ai',
                action: 'improve_project',
                data: {
                    improved_description: cleanText(result.improved_description, 3500),
                    notes: cleanText(result.notes, 600),
                },
            });
        }

        if (action === 'analyze_resume') {
            const uploadId = Number(req.body.upload_id || 0);
            const targetRole = cleanText(req.body.target_role, 150);

            if (!Number.isInteger(uploadId) || uploadId <= 0) {
                return sendError(res, 'A valid uploaded resume is required for analysis.', 422);
            }
            if (!targetRole) {
                return sendError(res, 'Please specify your target job role.', 422);
            }

            const [rows] = await pool.execute(
                'SELECT upload_id, original_filename, extracted_text FROM uploaded_resumes WHERE upload_id = ? AND user_id = ? LIMIT 1',
                [uploadId, userId]
            );
            if (!rows.length || !String(rows[0].extracted_text || '').trim()) {
                return sendError(res, 'Uploaded resume text not found or access denied.', 404);
            }

            const uploadRow = rows[0];
            const resumeText = cleanText(uploadRow.extracted_text, 16000);

            let analysis;
            let aiGenerated = false;
            let provider = 'built_in_analyzer';

            if (useClaude) {
                const systemPrompt =
                    'You are an expert technical recruiter and resume reviewer. Analyze the extracted resume text against the target job role. Base all feedback strictly on the actual text provided. Clearly distinguish suggestions from facts. Respond strictly with valid JSON.';
                const userPrompt = `Analyze this resume for the target role: "${targetRole}".\n\nExtracted Resume Text:\n"""\n${resumeText}\n"""\n\nReturn strictly valid JSON with this exact schema:\n{\n  "overall_assessment": "2-3 sentence honest summary",\n  "strengths": ["..."],\n  "improvement_suggestions": ["..."],\n  "summary_suggestions": "Specific suggestion for improving the professional summary",\n  "project_description_suggestions": [\n    {"project": "Project name or area", "suggestion": "Actionable improvement without fabricating metrics"}\n  ],\n  "formatting_recommendations": ["..."],\n  "missing_skills": [\n    {"skill_name": "...", "category": "Technical|Frontend|Backend|Database|Cloud|Tools|Soft Skills", "reason": "Why it matters for this role"}\n  ],\n  "recommended_skills": [\n    {"skill_name": "...", "category": "Technical|Frontend|Backend|Database|Cloud|Tools|Soft Skills", "priority": "High|Medium", "reason": "How it strengthens the candidate profile"}\n  ]\n}`;

                const raw = await callClaudeApi(systemPrompt, userPrompt, 2000);
                analysis = decodeClaudeJson(raw);
                aiGenerated = true;
                provider = 'claude_ai';
            } else {
                analysis = generateLocalResumeAnalysis(resumeText, targetRole);
            }

            const skillNames = Array.from(
                new Set(
                    [...(analysis.missing_skills || []), ...(analysis.recommended_skills || [])]
                        .map((sk) => cleanText(sk && sk.skill_name, 100))
                        .filter(Boolean)
                )
            );

            const suggestionSummary = cleanText(analysis.overall_assessment || '', 2000);

            const [saveRes] = await pool.execute(
                'INSERT INTO ai_recommendations (user_id, target_role, recommended_skills, improvement_suggestions) VALUES (?, ?, ?, ?)',
                [userId, targetRole, JSON.stringify(skillNames), cleanText(suggestionSummary, 10000)]
            );

            return sendSuccess(res, {
                ai_generated: aiGenerated,
                provider,
                action: 'analyze_resume',
                recommendation_id: saveRes.insertId,
                original_filename: uploadRow.original_filename,
                target_role: targetRole,
                analysis,
            });
        }

        if (action === 'recommend_skills') {
            const targetRole = cleanText(req.body.target_role, 150);
            if (!targetRole) {
                return sendError(res, 'Please enter a desired target job role.', 422);
            }

            const [existingSkills] = await pool.execute(
                'SELECT skill_name, category, proficiency FROM skills WHERE user_id = ? ORDER BY skill_name ASC',
                [userId]
            );

            let rec;
            let aiGenerated = false;
            let provider = 'built_in_analyzer';

            if (useClaude) {
                const systemPrompt =
                    "You are a career skills advisor. Compare a candidate's existing saved skills with industry expectations for their target job role. Recommend practical technical and soft skills with clear explanations of why each skill is valuable. Respond strictly with valid JSON.";
                const userPrompt = `Target Job Role: "${targetRole}"\nExisting Candidate Skills JSON: ${JSON.stringify(existingSkills)}\n\nReturn strictly valid JSON with this exact schema:\n{\n  "role_overview": "Brief overview of core competencies expected for ${targetRole}",\n  "matching_skills": ["Existing skills that fit well"],\n  "missing_skills": [\n    {"skill_name": "...", "category": "Technical|Frontend|Backend|Database|Cloud|Tools|Soft Skills", "priority": "High|Medium", "reason": "Why this gap matters"}\n  ],\n  "recommended_skills": [\n    {"skill_name": "...", "category": "Technical|Frontend|Backend|Database|Cloud|Tools|Soft Skills", "proficiency_target": "Intermediate|Advanced", "reason": "Why this skill is useful for ${targetRole}", "learning_tip": "Practical next step to learn or demonstrate it"}\n  ],\n  "soft_skills": [\n    {"skill_name": "...", "reason": "Why this soft skill helps in ${targetRole}"}\n  ]\n}`;

                const raw = await callClaudeApi(systemPrompt, userPrompt, 1800);
                rec = decodeClaudeJson(raw);
                aiGenerated = true;
                provider = 'claude_ai';
            } else {
                rec = generateLocalSkillRecommendations(targetRole, existingSkills);
            }

            const recSkillNames = Array.from(
                new Set(
                    [...(rec.missing_skills || []), ...(rec.recommended_skills || [])]
                        .map((sk) => cleanText(sk && sk.skill_name, 100))
                        .filter(Boolean)
                )
            );

            const [saveRes] = await pool.execute(
                'INSERT INTO ai_recommendations (user_id, target_role, recommended_skills, improvement_suggestions) VALUES (?, ?, ?, ?)',
                [userId, targetRole, JSON.stringify(recSkillNames), cleanText(rec.role_overview, 10000)]
            );

            return sendSuccess(res, {
                ai_generated: aiGenerated,
                provider,
                action: 'recommend_skills',
                recommendation_id: saveRes.insertId,
                target_role: targetRole,
                existing_skills: existingSkills,
                recommendations: rec,
            });
        }

        return sendError(res, 'Unsupported action requested.', 422);
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    getRecommendations,
    handleClaudeAction,
};
