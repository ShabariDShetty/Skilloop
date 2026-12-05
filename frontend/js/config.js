/**
 * Skill Loop - Frontend Runtime Configuration
 *
 * Centralizes BACKEND_URL so no localhost URLs are scattered across pages.
 * For production (Vercel / Netlify), update the production URL below or inject
 * window.SKILL_LOOP_BACKEND_URL before loading this script.
 */
(function () {
    'use strict';

    const host = window.location.hostname;
    const isLocalHost = host === 'localhost' || host === '127.0.0.1';
    const localProtocol = window.location.protocol === 'https:' ? 'https:' : 'http:';

    const defaultBackendUrl = isLocalHost
        ? `${localProtocol}//${host}:5000`
        : 'https://your-skill-loop-backend.onrender.com';

    const resolvedUrl = (window.SKILL_LOOP_BACKEND_URL || defaultBackendUrl).replace(/\/+$/, '');

    window.SKILL_LOOP_CONFIG = {
        BACKEND_URL: resolvedUrl,
    };
})();
