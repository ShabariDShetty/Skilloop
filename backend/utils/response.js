'use strict';

/**
 * Standardized JSON response helpers.
 */
function sendSuccess(res, payload = {}, statusCode = 200) {
    return res.status(statusCode).json({
        success: true,
        ...payload,
    });
}

function sendError(res, message = 'Request failed.', statusCode = 400, extra = {}) {
    return res.status(statusCode).json({
        success: false,
        error: message,
        ...extra,
    });
}

module.exports = {
    sendSuccess,
    sendError,
};
