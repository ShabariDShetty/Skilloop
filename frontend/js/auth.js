/**
 * Skill Loop - Signup, Login, and Profile Page Handlers
 */

(function () {
    'use strict';

    const {
        apiRequest,
        fetchSessionStatus,
        requirePageAuth,
        logoutUser,
        escapeHtml,
        showAlert,
        setButtonLoading,
        formatDate,
    } = window.SkillLoopAPI;

    async function initAuthPages() {
        const signupForm = document.getElementById('signupForm');
        const loginForm = document.getElementById('loginForm');
        if (!signupForm && !loginForm) return;

        // Redirect already-logged-in users directly to dashboard
        try {
            const status = await fetchSessionStatus(true);
            if (status && status.authenticated) {
                window.location.href = 'dashboard.html';
                return;
            }
        } catch (err) {
            // Ignore initial check errors if backend isn't reachable yet
        }

        if (signupForm) {
            signupForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                showAlert('authAlert', '');

                const fullName = document.getElementById('fullName').value.trim();
                const email = document.getElementById('email').value.trim();
                const password = document.getElementById('password').value;
                const confirmPassword = document.getElementById('confirmPassword').value;
                const submitBtn = document.getElementById('signupSubmitBtn');

                if (fullName.length < 2) {
                    showAlert('authAlert', 'Please enter your full name (at least 2 characters).');
                    return;
                }
                if (!email) {
                    showAlert('authAlert', 'Please enter a valid email address.');
                    return;
                }
                if (password.length < 8) {
                    showAlert('authAlert', 'Password must be at least 8 characters long.');
                    return;
                }
                if (password !== confirmPassword) {
                    showAlert('authAlert', 'Passwords do not match.');
                    return;
                }

                setButtonLoading(submitBtn, true, 'Creating Account...');
                try {
                    await apiRequest('auth/signup', {
                        method: 'POST',
                        skipAuthRedirect: true,
                        body: {
                            full_name: fullName,
                            email,
                            password,
                            confirm_password: confirmPassword,
                        },
                    });
                    showAlert('authAlert', 'Account created! Redirecting to your dashboard...', 'success');
                    setTimeout(() => {
                        window.location.href = 'dashboard.html';
                    }, 500);
                } catch (err) {
                    showAlert('authAlert', err.message || 'Signup failed. Please check your details.');
                    setButtonLoading(submitBtn, false);
                }
            });
        }

        if (loginForm) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                showAlert('authAlert', '');

                const email = document.getElementById('email').value.trim();
                const password = document.getElementById('password').value;
                const submitBtn = document.getElementById('loginSubmitBtn');

                if (!email || !password) {
                    showAlert('authAlert', 'Please enter both your email and password.');
                    return;
                }

                setButtonLoading(submitBtn, true, 'Signing In...');
                try {
                    await apiRequest('auth/login', {
                        method: 'POST',
                        skipAuthRedirect: true,
                        body: { email, password },
                    });
                    showAlert('authAlert', 'Welcome back! Redirecting to dashboard...', 'success');
                    setTimeout(() => {
                        window.location.href = 'dashboard.html';
                    }, 400);
                } catch (err) {
                    showAlert('authAlert', err.message || 'Invalid email or password.');
                    setButtonLoading(submitBtn, false);
                }
            });
        }
    }

    async function loadProfileData() {
        const res = await apiRequest('profile', { method: 'GET' });
        const p = res.profile || {};
        const stats = res.stats || {};

        document.getElementById('profFullName').value = p.full_name || '';
        document.getElementById('profEmail').value = p.email || '';
        document.getElementById('profPhone').value = p.phone || '';
        document.getElementById('profLocation').value = p.location || '';
        document.getElementById('profLinkedin').value = p.linkedin_url || '';
        document.getElementById('profPortfolio').value = p.portfolio_url || '';

        document.getElementById('profMemberSince').textContent = formatDate(p.created_at);
        document.getElementById('profResumeCount').textContent = stats.resume_count ?? 0;
        document.getElementById('profSkillCount').textContent = stats.skill_count ?? 0;
        document.getElementById('profRecCount').textContent = stats.recommendation_count ?? 0;

        const navUser = document.getElementById('navUserName');
        if (navUser && p.full_name) navUser.textContent = p.full_name;

        const skillsList = document.getElementById('profileSkillsList');
        const skills = res.skills || [];
        if (!skills.length) {
            skillsList.innerHTML = '<p style="color: var(--text-muted); font-size: 0.92rem;">No saved skills yet.</p>';
        } else {
            skillsList.innerHTML = skills.map((s) => `
                <span class="skill-chip">
                    <strong>${escapeHtml(s.skill_name)}</strong>
                    <span style="color: var(--text-muted); font-size: 0.78rem;">${escapeHtml(s.proficiency)}</span>
                    <button type="button" class="js-prof-del-skill" data-id="${Number(s.skill_id)}"
                        style="border: none; background: transparent; color: var(--danger); cursor: pointer; font-weight: 700;"
                        aria-label="Delete ${escapeHtml(s.skill_name)}">&times;</button>
                </span>
            `).join('');

            skillsList.querySelectorAll('.js-prof-del-skill').forEach((btn) => {
                btn.addEventListener('click', async () => {
                    try {
                        await apiRequest(`skills/${Number(btn.dataset.id)}`, {
                            method: 'DELETE',
                            body: {},
                        });
                        showAlert('profileAlert', 'Skill removed from your profile.', 'success');
                        await loadProfileData();
                    } catch (err) {
                        showAlert('profileAlert', err.message || 'Failed to delete skill.');
                    }
                });
            });
        }
    }

    async function initProfilePage() {
        const profileForm = document.getElementById('profileForm');
        if (!profileForm) return;

        const user = await requirePageAuth();
        if (!user) return;

        const profileLogoutBtn = document.getElementById('profileLogoutBtn');
        if (profileLogoutBtn) {
            profileLogoutBtn.addEventListener('click', logoutUser);
        }

        try {
            await loadProfileData();
        } catch (err) {
            showAlert('profileAlert', err.message || 'Failed to load profile.');
        }

        profileForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            showAlert('profileAlert', '');
            const btn = document.getElementById('saveProfileBtn');

            const payload = {
                full_name: document.getElementById('profFullName').value.trim(),
                email: document.getElementById('profEmail').value.trim(),
                phone: document.getElementById('profPhone').value.trim(),
                location: document.getElementById('profLocation').value.trim(),
                linkedin_url: document.getElementById('profLinkedin').value.trim(),
                portfolio_url: document.getElementById('profPortfolio').value.trim(),
                current_password: document.getElementById('currentPassword').value,
                new_password: document.getElementById('newPassword').value,
            };

            if (payload.full_name.length < 2) {
                showAlert('profileAlert', 'Full name must be at least 2 characters.');
                return;
            }
            if (!payload.email) {
                showAlert('profileAlert', 'Email address is required.');
                return;
            }

            setButtonLoading(btn, true, 'Saving...');
            try {
                await apiRequest('profile', {
                    method: 'PUT',
                    body: payload,
                });
                document.getElementById('currentPassword').value = '';
                document.getElementById('newPassword').value = '';
                showAlert('profileAlert', 'Profile updated successfully!', 'success');
                await loadProfileData();
            } catch (err) {
                showAlert('profileAlert', err.message || 'Failed to update profile.');
            } finally {
                setButtonLoading(btn, false);
            }
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        initAuthPages();
        initProfilePage();
    });
})();
