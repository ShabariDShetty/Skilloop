'use strict';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanText(value, maxLength = 500) {
    if (value === null || value === undefined) return '';
    return String(value).trim().slice(0, maxLength);
}

function isValidEmail(email) {
    return typeof email === 'string' && email.length <= 150 && EMAIL_REGEX.test(email);
}

/**
 * Validate optional URL (returns '' when empty, null when invalid, normalized URL when valid).
 */
function validateOptionalUrl(rawUrl, maxLength = 255) {
    const trimmed = cleanText(rawUrl, maxLength);
    if (!trimmed) return '';

    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    try {
        const parsed = new URL(normalized);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            return null;
        }
        return normalized.slice(0, maxLength);
    } catch {
        return null;
    }
}

/**
 * Parse optional 4-digit year (returns null when blank, false when invalid, integer when valid).
 */
function parseOptionalYear(value) {
    const raw = String(value ?? '').trim();
    if (!raw) return null;
    if (!/^\d{4}$/.test(raw)) return false;
    const yr = Number(raw);
    if (yr < 1950 || yr > 2040) return false;
    return yr;
}

function isReadableResumeText(text) {
    if (typeof text !== 'string' || text.length < 30) return false;
    const alnumMatches = text.match(/[A-Za-z0-9]/g) || [];
    const ratio = alnumMatches.length / Math.max(1, text.length);
    return ratio >= 0.45 && alnumMatches.length >= 20;
}

module.exports = {
    cleanText,
    isValidEmail,
    validateOptionalUrl,
    parseOptionalYear,
    isReadableResumeText,
};
