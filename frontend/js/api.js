/**
 * Skill Loop - Core API Client, CSRF Manager, Auth Guard & UI Helpers
 */

(function () {
    'use strict';

    const config = window.SKILL_LOOP_CONFIG || {};
    const BACKEND_URL = String(config.BACKEND_URL || '').replace(/\/+$/, '');
    const API_BASE = `${BACKEND_URL}/api`;

    let csrfToken = null;
    let currentUser = null;
    let appFeatures = { claude_ai: false, youtube: false };

    function escapeHtml(value) {
        if (value === null || value === undefined) return '';
        return String(value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function checkProtocolWarning() {
        if (window.location.protocol === 'file:') {
            const banner = document.createElement('div');
            banner.className = 'alert alert-error';
            banner.style.margin = '16px auto';
            banner.style.maxWidth = '960px';
            banner.innerHTML =
                '<strong>Run via Node.js Dev Server:</strong> You opened this page using <code>file://</code>. ' +
                'Start the frontend dev server (<code>npm run dev</code> in <code>frontend/</code>) and backend server (<code>npm start</code> in <code>backend/</code>).';
            document.body.prepend(banner);
        }
    }

    async function fetchSessionStatus(force = false) {
        if (!force && csrfToken) {
            return { authenticated: Boolean(currentUser), user: currentUser, csrf_token: csrfToken };
        }
        const res = await fetch(`${API_BASE}/auth/session`, {
            method: 'GET',
            credentials: 'include',
            headers: { Accept: 'application/json' },
        });
        const data = await res.json();
        if (data && data.csrf_token) {
            csrfToken = data.csrf_token;
        }
        currentUser = data && data.authenticated ? data.user : null;
        if (data && data.features) {
            appFeatures = {
                claude_ai: Boolean(data.features.claude_ai),
                youtube: Boolean(data.features.youtube),
            };
        }
        return data;
    }

    async function ensureCsrfToken() {
        if (!csrfToken) {
            await fetchSessionStatus(true);
        }
        return csrfToken;
    }

    async function apiRequest(endpoint, options = {}) {
        const cleanEndpoint = String(endpoint || '').replace(/^\/+/, '');
        const method = (options.method || 'GET').toUpperCase();
        const isFormData = options.body instanceof FormData;
        const headers = Object.assign({ Accept: 'application/json' }, options.headers || {});

        if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
            const token = await ensureCsrfToken();
            if (token) {
                headers['X-CSRF-Token'] = token;
            }
        }

        let body = options.body;
        if (body && !isFormData && typeof body !== 'string') {
            headers['Content-Type'] = 'application/json';
            body = JSON.stringify(body);
        }

        let response;
        try {
            response = await fetch(`${API_BASE}/${cleanEndpoint}`, {
                method,
                headers,
                body,
                credentials: 'include',
            });
        } catch (networkErr) {
            throw new Error(
                `Cannot reach the backend API (${BACKEND_URL}). Please make sure the Node.js backend and MySQL server are running.`
            );
        }

        let data;
        try {
            data = await response.json();
        } catch (err) {
            throw new Error(`Server returned an invalid response (HTTP ${response.status}).`);
        }

        if (data && data.csrf_token) {
            csrfToken = data.csrf_token;
        }

        if (!response.ok || data.success === false) {
            if (response.status === 401 && !options.skipAuthRedirect) {
                window.location.href = 'login.html';
                return data;
            }
            const err = new Error(data.error || `Request failed (HTTP ${response.status}).`);
            err.status = response.status;
            err.data = data;
            throw err;
        }

        return data;
    }

    function showAlert(target, message, type = 'error') {
        const el = typeof target === 'string' ? document.getElementById(target) : target;
        if (!el) return;
        if (!message) {
            el.className = 'hidden';
            el.innerHTML = '';
            return;
        }
        const cls = type === 'success' ? 'alert-success' : type === 'info' ? 'alert-info' : 'alert-error';
        el.className = `alert ${cls}`;
        el.innerHTML = `<span>${escapeHtml(message)}</span>`;
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function setButtonLoading(btn, isLoading, loadingText = 'Please wait...') {
        if (!btn) return;
        if (isLoading) {
            if (!btn.dataset.originalHtml) {
                btn.dataset.originalHtml = btn.innerHTML;
            }
            btn.disabled = true;
            btn.innerHTML = `<span class="spinner"></span> ${escapeHtml(loadingText)}`;
        } else {
            btn.disabled = false;
            if (btn.dataset.originalHtml) {
                btn.innerHTML = btn.dataset.originalHtml;
            }
        }
    }

    function initMobileNav() {
        const toggle = document.getElementById('navToggle');
        const links = document.getElementById('navLinks');
        if (toggle && links) {
            toggle.addEventListener('click', () => {
                links.classList.toggle('open');
            });
        }
    }

    async function logoutUser() {
        try {
            await apiRequest('auth/logout', { method: 'POST', body: {}, skipAuthRedirect: true });
        } catch (err) {
            console.error('Logout error:', err);
        }
        csrfToken = null;
        currentUser = null;
        window.location.href = 'login.html';
    }

    async function requirePageAuth() {
        try {
            const status = await fetchSessionStatus(true);
            if (!status || !status.authenticated) {
                window.location.href = 'login.html';
                return null;
            }
            const navUser = document.getElementById('navUserName');
            if (navUser && status.user) {
                navUser.textContent = status.user.full_name;
            }
            const logoutBtn = document.getElementById('logoutBtn');
            if (logoutBtn && !logoutBtn.dataset.bound) {
                logoutBtn.dataset.bound = '1';
                logoutBtn.addEventListener('click', logoutUser);
            }
            return status.user;
        } catch (err) {
            window.location.href = 'login.html';
            return null;
        }
    }

    function formatDate(dateStr) {
        if (!dateStr) return '—';
        const d = new Date(String(dateStr).replace(' ', 'T'));
        if (Number.isNaN(d.getTime())) return String(dateStr);
        return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
    }

    document.addEventListener('DOMContentLoaded', () => {
        checkProtocolWarning();
        initMobileNav();
    });

    window.SkillLoopAPI = {
        BACKEND_URL,
        API_BASE,
        apiRequest,
        fetchSessionStatus,
        getFeatures: () => ({ ...appFeatures }),
        requirePageAuth,
        logoutUser,
        escapeHtml,
        showAlert,
        setButtonLoading,
        formatDate,
    };
})();
