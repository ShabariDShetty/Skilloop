'use strict';

const multer = require('multer');
const { sendError } = require('../utils/response');

function notFoundHandler(_req, res) {
    return sendError(res, 'API endpoint not found.', 404);
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return sendError(res, 'Uploaded file exceeds the maximum allowed size of 5 MB.', 413);
        }
        return sendError(res, `File upload error: ${err.message}`, 422);
    }

    const status = err.statusCode || err.status || 500;
    if (status >= 500 && status !== 502 && status !== 503) {
        console.error('Unhandled Skill Loop server error:', err);
        return sendError(res, 'An internal server error occurred. Please try again.', 500);
    }

    const extra = err.code ? { code: err.code } : {};
    return sendError(res, err.message || 'Request failed.', status, extra);
}

module.exports = {
    notFoundHandler,
    errorHandler,
};
