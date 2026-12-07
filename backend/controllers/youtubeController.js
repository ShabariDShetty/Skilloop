'use strict';

const { pool } = require('../config/db');
const { searchYouTubeVideos } = require('../services/youtubeService');
const { getCourseOptionsForSkill } = require('../services/courseService');
const { matchJobOpportunities, buildLearningRoadmap } = require('../services/opportunityService');
const { cleanText } = require('../utils/validators');
const { sendSuccess, sendError } = require('../utils/response');

async function searchTutorials(req, res, next) {
    try {
        const rawQuery = cleanText(req.query.q || req.query.skill || '', 120);
        if (!rawQuery) {
            return sendError(res, 'Please provide a skill or topic query (?q=...).', 422);
        }

        const searchTerm = /\btutorial|course|learn|guide\b/i.test(rawQuery)
            ? rawQuery
            : `${rawQuery} tutorial for beginners`;

        const maxResults = Number(req.query.maxResults || 4);
        const videos = await searchYouTubeVideos(searchTerm, maxResults);

        return sendSuccess(res, {
            query: rawQuery,
            videos,
        });
    } catch (err) {
        return next(err);
    }
}

async function getSkillCourses(req, res, next) {
    try {
        const singleSkill = cleanText(req.query.skill || req.query.q || '', 100);
        const multiRaw = String(req.query.skills || '').trim();

        let skillList = [];
        if (multiRaw) {
            skillList = multiRaw
                .split(',')
                .map((s) => cleanText(s, 100))
                .filter(Boolean)
                .slice(0, 6);
        } else if (singleSkill) {
            skillList = [singleSkill];
        }

        if (!skillList.length) {
            return sendError(res, 'Please provide at least one skill (?skill=... or ?skills=...).', 422);
        }

        const results = await Promise.all(
            skillList.map(async (skillName) => ({
                skill_name: skillName,
                courses: await getCourseOptionsForSkill(skillName),
            }))
        );

        return sendSuccess(res, {
            items: results,
        });
    } catch (err) {
        return next(err);
    }
}

async function getLearningRoadmap(req, res, next) {
    try {
        const userId = req.user.user_id;
        const targetRole = cleanText(req.query.role || '', 120);
        const focusRaw = String(req.query.skills || '').trim();
        const focusSkills = focusRaw
            ? focusRaw.split(',').map((s) => cleanText(s, 100)).filter(Boolean).slice(0, 8)
            : [];

        const [savedSkills] = await pool.execute(
            'SELECT skill_id, skill_name, category, proficiency FROM skills WHERE user_id = ? ORDER BY skill_id DESC',
            [userId]
        );

        const roadmap = await buildLearningRoadmap({
            savedSkills,
            focusSkills,
            targetRole,
        });

        return sendSuccess(res, { roadmap });
    } catch (err) {
        return next(err);
    }
}

async function getJobOpportunities(req, res, next) {
    try {
        const userId = req.user.user_id;
        const targetRole = cleanText(req.query.role || '', 120);

        const [savedSkills] = await pool.execute(
            'SELECT skill_id, skill_name, category, proficiency FROM skills WHERE user_id = ? ORDER BY skill_name ASC',
            [userId]
        );

        const opportunities = matchJobOpportunities(savedSkills, targetRole);

        return sendSuccess(res, {
            saved_skill_count: savedSkills.length,
            opportunities,
        });
    } catch (err) {
        return next(err);
    }
}

async function getStudyPlanProgress(req, res, next) {
    try {
        const userId = req.user.user_id;
        const [rows] = await pool.execute(
            'SELECT week_key, completed FROM study_plan_progress WHERE user_id = ?',
            [userId]
        );
        const progress = {};
        for (const row of rows) {
            progress[row.week_key] = Boolean(row.completed);
        }
        return sendSuccess(res, { progress });
    } catch (err) {
        return next(err);
    }
}

async function saveStudyPlanProgress(req, res, next) {
    try {
        const userId = req.user.user_id;
        const weekKey = cleanText(req.body.week_key || '', 40);
        const completed = req.body.completed ? 1 : 0;

        if (!weekKey) {
            return sendError(res, 'Week key is required.', 422);
        }

        await pool.execute(
            `INSERT INTO study_plan_progress (user_id, week_key, completed)
             VALUES (?, ?, ?)
             ON DUPLICATE KEY UPDATE completed = VALUES(completed)`,
            [userId, weekKey, completed]
        );

        return sendSuccess(res, {
            week_key: weekKey,
            completed: Boolean(completed),
        });
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    searchTutorials,
    getSkillCourses,
    getLearningRoadmap,
    getJobOpportunities,
    getStudyPlanProgress,
    saveStudyPlanProgress,
};
