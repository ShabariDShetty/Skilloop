'use strict';

const express = require('express');
const resumeController = require('../controllers/resumeController');
const { requireAuth, requireCsrf } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/', resumeController.listResumes);
router.post('/', requireCsrf, resumeController.createResume);
router.get('/:id', resumeController.getResume);
router.put('/:id', requireCsrf, resumeController.updateResume);
router.delete('/:id', requireCsrf, resumeController.deleteResume);

module.exports = router;
