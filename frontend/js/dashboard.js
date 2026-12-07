/**
 * Skill Loop - Dashboard Logic
 */

(function () {
    'use strict';

    const { apiRequest, requirePageAuth, escapeHtml, showAlert, formatDate } = window.SkillLoopAPI;

    async function loadDashboard() {
        const user = await requirePageAuth();
        if (!user) return;

        const welcomeNameEl = document.getElementById('welcomeUserName');
        if (welcomeNameEl) {
            welcomeNameEl.textContent = user.full_name || 'Creator';
        }

        try {
            const data = await apiRequest('dashboard', { method: 'GET' });

            if (data.user && welcomeNameEl) {
                welcomeNameEl.textContent = data.user.full_name;
            }

            const stats = data.stats || {};
            document.getElementById('statTotalResumes').textContent = stats.total_resumes ?? 0;
            document.getElementById('statTotalSkills').textContent = stats.total_skills ?? 0;
            document.getElementById('statTotalRecommendations').textContent = stats.total_recommendations ?? 0;
            document.getElementById('statTotalUploads').textContent = stats.total_uploads ?? 0;

            renderRecentResumes(data.recent_resumes || []);
            renderSavedSkills(data.saved_skills || []);
            renderRecentRecommendations(data.recent_recommendations || []);
            await loadDashboardJobs();
        } catch (err) {
            showAlert('dashboardAlert', err.message || 'Unable to load dashboard data.');
        }
    }

    async function loadDashboardJobs() {
        const container = document.getElementById('dashboardJobsList');
        if (!container) return;

        try {
            const res = await apiRequest('jobs', { method: 'GET' });
            const jobs = (res.opportunities || []).slice(0, 3);
            if (!jobs.length) {
                container.innerHTML = '<p style="color: var(--text-muted);">Add skills to unlock matched job opportunities.</p>';
                return;
            }
            container.innerHTML = jobs.map((job) => `
                <article class="repeater-item" style="margin-bottom: 0; display: flex; flex-direction: column; gap: 8px;">
                    <div style="display: flex; justify-content: space-between; align-items: start; gap: 8px;">
                        <strong style="font-size: 0.96rem;">${escapeHtml(job.title)}</strong>
                        <span class="badge badge-success">${Number(job.match_percent || 0)}% Match</span>
                    </div>
                    <div class="match-bar-track" style="margin: 2px 0 4px;">
                        <div class="match-bar-fill" style="width: ${Math.max(8, Number(job.match_percent || 0))}%;"></div>
                    </div>
                    <p style="font-size: 0.84rem; color: var(--text-muted);">${escapeHtml(job.level)} &bull; ${escapeHtml(job.work_type)}</p>
                    <div class="course-pill-row" style="margin-top: auto;">
                        ${(job.apply_links || []).slice(0, 2).map((l) => `
                            <a href="${escapeHtml(l.url)}" target="_blank" rel="noopener noreferrer" class="course-pill">${escapeHtml(l.platform)} &rarr;</a>
                        `).join('')}
                    </div>
                </article>
            `).join('');
        } catch (err) {
            container.innerHTML = '<p style="color: var(--text-muted);">Unable to load job opportunities right now.</p>';
        }
    }

    function renderRecentResumes(resumes) {
        const container = document.getElementById('recentResumesList');
        if (!container) return;

        const primaryCta = document.querySelector('.page-header a[href^="create-resume.html"]');
        const secondaryCta = document.querySelector('a.btn-soft[href^="create-resume.html"]');

        if (!resumes.length) {
            if (primaryCta) {
                primaryCta.textContent = '+ Create New Resume';
                primaryCta.href = 'create-resume.html';
            }
            if (secondaryCta) {
                secondaryCta.classList.remove('hidden');
            }
            container.innerHTML = `
                <div class="card" style="text-align: center; padding: 36px 20px;">
                    <h3 style="margin-bottom: 8px;">No resume created yet</h3>
                    <p style="color: var(--text-muted); margin-bottom: 18px;">
                        Create your resume from scratch or upload an existing one for AI skill matching.
                    </p>
                    <a href="create-resume.html" class="btn btn-primary">Create Your Resume</a>
                </div>`;
            return;
        }

        const primaryResumeId = Number(resumes[0].resume_id);
        if (primaryCta) {
            primaryCta.textContent = 'Edit My Resume';
            primaryCta.href = `create-resume.html?id=${primaryResumeId}`;
        }
        if (secondaryCta) {
            secondaryCta.classList.add('hidden');
        }

        container.innerHTML = resumes.map((r) => `
            <div class="card card-hover" data-resume-id="${Number(r.resume_id)}">
                <div class="card-header" style="margin-bottom: 10px;">
                    <div>
                        <h3 style="font-size: 1.05rem;">${escapeHtml(r.resume_title)}</h3>
                        <p style="font-size: 0.88rem; color: var(--primary); font-weight: 600; margin-top: 2px;">
                            ${escapeHtml(r.target_role)}
                        </p>
                    </div>
                    <span class="badge">Updated ${escapeHtml(formatDate(r.updated_at))}</span>
                </div>
                <div class="skill-chip-grid" style="margin-bottom: 16px;">
                    <span class="skill-chip">${Number(r.education_count || 0)} Education</span>
                    <span class="skill-chip">${Number(r.skill_count || 0)} Skills</span>
                    <span class="skill-chip">${Number(r.project_count || 0)} Projects</span>
                </div>
                <div style="display: flex; flex-wrap: wrap; gap: 8px;">
                    <a href="resume-preview.html?id=${Number(r.resume_id)}" class="btn btn-primary btn-sm">Preview / PDF</a>
                    <a href="create-resume.html?id=${Number(r.resume_id)}" class="btn btn-secondary btn-sm">Edit</a>
                    <button type="button" class="btn btn-danger btn-sm js-delete-resume" data-id="${Number(r.resume_id)}" data-title="${escapeHtml(r.resume_title)}">Delete</button>
                </div>
            </div>
        `).join('');

        container.querySelectorAll('.js-delete-resume').forEach((btn) => {
            btn.addEventListener('click', async () => {
                const id = Number(btn.dataset.id);
                const title = btn.dataset.title || 'this resume';
                if (!window.confirm(`Delete "${title}"? This removes its education, project, and experience entries permanently.`)) {
                    return;
                }
                btn.disabled = true;
                try {
                    await apiRequest(`resumes/${id}`, {
                        method: 'DELETE',
                        body: {},
                    });
                    showAlert('dashboardAlert', 'Resume deleted successfully.', 'success');
                    await loadDashboard();
                } catch (err) {
                    showAlert('dashboardAlert', err.message || 'Failed to delete resume.');
                    btn.disabled = false;
                }
            });
        });
    }

    function renderSavedSkills(skills) {
        const container = document.getElementById('dashboardSkillsList');
        if (!container) return;

        if (!skills.length) {
            container.innerHTML = '<p style="color: var(--text-muted); font-size: 0.92rem;">No saved skills yet. Add skills in the Resume Builder or AI Skills page.</p>';
            return;
        }

        container.innerHTML = `<div class="skill-chip-grid">${skills.map((s) => `
            <span class="skill-chip">
                <strong>${escapeHtml(s.skill_name)}</strong>
                <span style="color: var(--text-muted); font-size: 0.78rem;">${escapeHtml(s.proficiency)}</span>
            </span>
        `).join('')}</div>`;
    }

    function renderRecentRecommendations(items) {
        const container = document.getElementById('dashboardRecommendationsList');
        if (!container) return;

        if (!items.length) {
            container.innerHTML = '<p style="color: var(--text-muted); font-size: 0.92rem;">No past role checks recorded yet.</p>';
            return;
        }

        container.innerHTML = items.map((rec) => {
            let skillsArr = [];
            try {
                const parsed = JSON.parse(rec.recommended_skills || '[]');
                if (Array.isArray(parsed)) skillsArr = parsed.slice(0, 6);
            } catch (e) {
                skillsArr = [];
            }

            return `
                <div class="repeater-item" style="padding: 14px; margin-bottom: 10px;">
                    <div style="display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; margin-bottom: 8px;">
                        <strong style="font-size: 0.95rem;">Target Role: ${escapeHtml(rec.target_role)}</strong>
                        <span class="badge">${escapeHtml(formatDate(rec.created_at))}</span>
                    </div>
                    ${skillsArr.length ? `
                        <div class="skill-chip-grid">
                            ${skillsArr.map((name) => `<span class="skill-chip">${escapeHtml(name)}</span>`).join('')}
                        </div>` : ''}
                </div>
            `;
        }).join('');
    }

    document.addEventListener('DOMContentLoaded', loadDashboard);
})();
