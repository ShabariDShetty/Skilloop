'use strict';

const express = require('express');
const sectionController = require('../controllers/sectionController');
const { requireAuth, requireCsrf } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth);

// Education
router.get('/education', sectionController.listEducation);
router.post('/education', requireCsrf, sectionController.createEducation);
router.put('/education/:id', requireCsrf, sectionController.updateEducation);
router.put('/education', requireCsrf, sectionController.updateEducation);
router.delete('/education/:id', requireCsrf, sectionController.deleteEducation);
router.delete('/education', requireCsrf, sectionController.deleteEducation);

// Skills
router.get('/skills', sectionController.listSkills);
router.post('/skills', requireCsrf, sectionController.createOrUpsertSkill);
router.put('/skills/:id', requireCsrf, sectionController.updateSkill);
router.put('/skills', requireCsrf, sectionController.updateSkill);
router.delete('/skills/:id', requireCsrf, sectionController.deleteSkill);
router.delete('/skills', requireCsrf, sectionController.deleteSkill);

// Projects
router.get('/projects', sectionController.listProjects);
router.post('/projects', requireCsrf, sectionController.createProject);
router.put('/projects/:id', requireCsrf, sectionController.updateProject);
router.put('/projects', requireCsrf, sectionController.updateProject);
router.delete('/projects/:id', requireCsrf, sectionController.deleteProject);
router.delete('/projects', requireCsrf, sectionController.deleteProject);

// Experience
router.get('/experience', sectionController.listExperience);
router.post('/experience', requireCsrf, sectionController.createExperience);
router.put('/experience/:id', requireCsrf, sectionController.updateExperience);
router.put('/experience', requireCsrf, sectionController.updateExperience);
router.delete('/experience/:id', requireCsrf, sectionController.deleteExperience);
router.delete('/experience', requireCsrf, sectionController.deleteExperience);

module.exports = router;
