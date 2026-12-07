'use strict';

const path = require('path');
const fs = require('fs/promises');
const { pool } = require('../config/db');
const { extractTextFromUploadedFile } = require('../services/fileParserService');
const { cleanText } = require('../utils/validators');
const { sendSuccess, sendError } = require('../utils/response');

async function listUploads(req, res, next) {
    try {
        const [uploads] = await pool.execute(
            `SELECT upload_id, original_filename, LEFT(extracted_text, 400) AS extracted_preview,
                    CHAR_LENGTH(extracted_text) AS char_count, uploaded_at
             FROM uploaded_resumes
             WHERE user_id = ?
             ORDER BY uploaded_at DESC
             LIMIT 10`,
            [req.user.user_id]
        );
        return sendSuccess(res, { uploads });
    } catch (err) {
        return next(err);
    }
}

async function uploadAndExtractResume(req, res, next) {
    if (!req.file) {
        return sendError(res, 'Please select a PDF or DOCX resume file to upload.', 422);
    }

    const filePath = req.file.path;
    const ext = path.extname(req.file.originalname || '').toLowerCase();
    const originalName = cleanText(
        path.basename(req.file.originalname || 'resume').replace(/[^\w\-. ]+/g, '_'),
        255
    ) || 'resume';

    try {
        const [existing] = await pool.execute(
            'SELECT upload_id FROM uploaded_resumes WHERE user_id = ? LIMIT 1',
            [req.user.user_id]
        );
        if (existing.length) {
            await fs.unlink(filePath).catch(() => {});
            return sendError(
                res,
                'Only one uploaded resume is allowed per account. Delete your existing uploaded resume first to upload a new one.',
                409
            );
        }

        const extractedText = await extractTextFromUploadedFile(filePath, ext);

        const [result] = await pool.execute(
            `INSERT INTO uploaded_resumes (user_id, original_filename, stored_filename, extracted_text)
             VALUES (?, ?, ?, ?)`,
            [req.user.user_id, originalName, req.file.filename, extractedText]
        );

        return sendSuccess(
            res,
            {
                message: 'Resume uploaded and text extracted successfully.',
                upload: {
                    upload_id: result.insertId,
                    original_filename: originalName,
                    char_count: extractedText.length,
                    extracted_preview: cleanText(extractedText, 600),
                    extracted_text: extractedText,
                },
            },
            201
        );
    } catch (err) {
        await fs.unlink(filePath).catch(() => {});
        if (err && err.code === 'ER_DUP_ENTRY') {
            return sendError(
                res,
                'Only one uploaded resume is allowed per account. Delete your existing uploaded resume first to upload a new one.',
                409
            );
        }
        return next(err);
    }
}

async function deleteUpload(req, res, next) {
    try {
        const userId = req.user.user_id;
        const uploadId = Number(req.params.id || 0);
        if (!Number.isInteger(uploadId) || uploadId <= 0) {
            return sendError(res, 'Invalid upload ID.', 400);
        }

        const [rows] = await pool.execute(
            'SELECT upload_id, stored_filename FROM uploaded_resumes WHERE upload_id = ? AND user_id = ? LIMIT 1',
            [uploadId, userId]
        );
        if (!rows.length) {
            return sendError(res, 'Uploaded resume not found or access denied.', 404);
        }

        await pool.execute('DELETE FROM uploaded_resumes WHERE upload_id = ? AND user_id = ?', [uploadId, userId]);
        if (rows[0].stored_filename) {
            const diskPath = path.join(__dirname, '..', 'uploads', path.basename(rows[0].stored_filename));
            await fs.unlink(diskPath).catch(() => {});
        }

        return sendSuccess(res, { message: 'Uploaded resume removed successfully.' });
    } catch (err) {
        return next(err);
    }
}

module.exports = {
    listUploads,
    uploadAndExtractResume,
    deleteUpload,
};
