'use strict';

const express = require('express');
const uploadController = require('../controllers/uploadController');
const { requireAuth, requireCsrf } = require('../middleware/authMiddleware');
const { uploadResumeMiddleware } = require('../middleware/uploadMiddleware');

const router = express.Router();

router.use(requireAuth);

router.get('/', uploadController.listUploads);
router.post('/', requireCsrf, uploadResumeMiddleware, uploadController.uploadAndExtractResume);
router.delete('/:id', requireCsrf, uploadController.deleteUpload);

module.exports = router;
