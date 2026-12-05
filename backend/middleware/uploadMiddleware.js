'use strict';

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const multer = require('multer');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (_req, _file, cb) => {
        cb(null, UPLOADS_DIR);
    },
    filename: (req, file, cb) => {
        const userId = req.user ? req.user.user_id : 0;
        const ext = path.extname(file.originalname || '').toLowerCase() === '.docx' ? 'docx' : 'pdf';
        const randomHex = crypto.randomBytes(16).toString('hex');
        cb(null, `u${userId}_${randomHex}.${ext}`);
    },
});

const allowedMimes = new Set([
    'application/pdf',
    'application/x-pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/octet-stream',
]);

function fileFilter(_req, file, cb) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (ext !== '.pdf' && ext !== '.docx') {
        const err = new Error('Only PDF (.pdf) and Word (.docx) files are permitted.');
        err.statusCode = 422;
        return cb(err);
    }

    if (file.mimetype && !allowedMimes.has(file.mimetype.toLowerCase())) {
        const err = new Error('File MIME type does not match a valid PDF or DOCX document.');
        err.statusCode = 422;
        return cb(err);
    }

    return cb(null, true);
}

const uploadResumeMiddleware = multer({
    storage,
    limits: {
        fileSize: MAX_UPLOAD_BYTES,
        files: 1,
    },
    fileFilter,
}).single('resume');

module.exports = {
    uploadResumeMiddleware,
    UPLOADS_DIR,
    MAX_UPLOAD_BYTES,
};
