'use strict';

const fs = require('fs/promises');
const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const { cleanText, isReadableResumeText } = require('../utils/validators');

function normalizeExtractedText(text) {
    return String(text || '')
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, ' ')
        .replace(/\r\n?/g, '\n')
        .split('\n')
        .map((line) => line.replace(/[ \t]+/g, ' ').trim())
        .filter(Boolean)
        .join('\n');
}

async function extractTextFromUploadedFile(filePath, ext) {
    let rawText = '';

    if (ext === '.pdf') {
        try {
            const rawBuffer = await fs.readFile(filePath);
            // Pass a fresh Uint8Array copy so pdf.js receives exact byte bounds without Node Buffer pool quirks
            const parsed = await pdfParse(new Uint8Array(rawBuffer), { version: 'v2.0.550' });
            rawText = parsed && parsed.text ? parsed.text : '';
        } catch (parseErr) {
            const msg = parseErr && parseErr.message ? parseErr.message : String(parseErr || 'Invalid PDF');
            const err = new Error(`Unable to read this PDF file (${msg}). Please upload a valid, uncorrupted text-based PDF or DOCX.`);
            err.statusCode = 422;
            throw err;
        }
    } else if (ext === '.docx') {
        try {
            const result = await mammoth.extractRawText({ path: filePath });
            rawText = result && result.value ? result.value : '';
        } catch (parseErr) {
            const msg = parseErr && parseErr.message ? parseErr.message : String(parseErr || 'Invalid DOCX');
            const err = new Error(`Unable to read this DOCX file (${msg}). Please upload a valid Word (.docx) or PDF file.`);
            err.statusCode = 422;
            throw err;
        }
    } else {
        const err = new Error('Unsupported file format.');
        err.statusCode = 422;
        throw err;
    }

    const normalized = normalizeExtractedText(rawText);
    if (!isReadableResumeText(normalized)) {
        const err = new Error(
            'Could not extract readable text from this file (it may be a scanned/image-only PDF or empty document). Please upload a text-based PDF or DOCX file.'
        );
        err.statusCode = 422;
        throw err;
    }

    return cleanText(normalized, 60000);
}

module.exports = {
    extractTextFromUploadedFile,
};
