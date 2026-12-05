'use strict';

const express = require('express');
const profileController = require('../controllers/profileController');
const { requireAuth, requireCsrf } = require('../middleware/authMiddleware');

const router = express.Router();

router.get('/', requireAuth, profileController.getProfile);
router.put('/', requireAuth, requireCsrf, profileController.updateProfile);
router.post('/', requireAuth, requireCsrf, profileController.updateProfile);

module.exports = router;
