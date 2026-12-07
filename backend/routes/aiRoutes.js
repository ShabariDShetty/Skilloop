'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const claudeController = require('../controllers/claudeController');
const youtubeController = require('../controllers/youtubeController');
const { requireAuth, requireCsrf } = require('../middleware/authMiddleware');

const router = express.Router();

const aiLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 30,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, error: 'AI/video rate limit reached. Please wait a few minutes and try again.' },
});

router.use(requireAuth);

// Claude AI routes
router.get('/ai/recommendations', claudeController.getRecommendations);
router.post('/ai/claude', aiLimiter, requireCsrf, claudeController.handleClaudeAction);

// YouTube Data API v3, Multi-Platform Courses, Learning Roadmap & Job Opportunities
router.get('/youtube/videos', aiLimiter, youtubeController.searchTutorials);
router.get('/courses', youtubeController.getSkillCourses);
router.get('/roadmap', youtubeController.getLearningRoadmap);
router.get('/roadmap/progress', youtubeController.getStudyPlanProgress);
router.post('/roadmap/progress', requireCsrf, youtubeController.saveStudyPlanProgress);
router.get('/jobs', youtubeController.getJobOpportunities);

module.exports = router;
