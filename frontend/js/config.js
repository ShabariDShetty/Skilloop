/**
 * Skill Loop - Frontend Runtime Configuration
 *
 * Centralizes BACKEND_URL so localhost uses port 5000 while Vercel production
 * uses the same-origin /api proxy defined in vercel.json (keeping session
 * cookies first-party across all browsers and privacy modes).
 */
(function () {
    'use strict';

    const host = window.location.hostname;
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';
    const localProtocol = window.location.protocol === 'https:' ? 'https:' : 'http:';

    const defaultBackendUrl = isLocalHost
        ? `${localProtocol}//${host}:5000`
        : '';

    const resolvedUrl = (window.SKILL_LOOP_BACKEND_URL || defaultBackendUrl).replace(/\/+$/, '');

    window.SKILL_LOOP_CONFIG = {
        BACKEND_URL: resolvedUrl,
    };
})();
