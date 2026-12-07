/**
 * Skill Loop - Resume Builder (create-resume.html) & Resume Preview (resume-preview.html)
 */

(function () {
    'use strict';

    const { apiRequest, getFeatures, requirePageAuth, escapeHtml, showAlert, setButtonLoading } = window.SkillLoopAPI;

    let editingResumeId = null;

    function getQueryParam(name) {
        return new URLSearchParams(window.location.search).get(name);
    }

    // ========================================================================
    // RESUME BUILDER (create-resume.html)
    // ========================================================================

    function createEducationRow(data = {}) {
        const div = document.createElement('div');
        div.className = 'repeater-item js-edu-item';
        div.innerHTML = `
            <div class="repeater-header">
                <span class="repeater-title">Education Entry</span>
                <button type="button" class="btn btn-danger btn-sm js-remove-row">Remove</button>
            </div>
            <div class="form-grid">
                <div class="form-group">
                    <label class="form-label">Institution Name *</label>
                    <input type="text" class="form-control js-edu-institution" value="${escapeHtml(data.institution || '')}" placeholder="e.g., Anna University" required />
                </div>
                <div class="form-group">
                    <label class="form-label">Degree *</label>
                    <input type="text" class="form-control js-edu-degree" value="${escapeHtml(data.degree || '')}" placeholder="e.g., B.E. / B.Tech / B.Sc" required />
                </div>
                <div class="form-group">
                    <label class="form-label">Field of Study *</label>
                    <input type="text" class="form-control js-edu-field" value="${escapeHtml(data.field_of_study || '')}" placeholder="e.g., Computer Science" required />
                </div>
                <div class="form-group">
                    <label class="form-label">CGPA / Percentage</label>
                    <input type="text" class="form-control js-edu-grade" value="${escapeHtml(data.grade || '')}" placeholder="e.g., 8.6 CGPA or 88%" />
                </div>
                <div class="form-group">
                    <label class="form-label">Start Year</label>
                    <input type="number" min="1950" max="2040" class="form-control js-edu-start" value="${escapeHtml(data.start_year || '')}" placeholder="2022" />
                </div>
                <div class="form-group">
                    <label class="form-label">Graduation Year</label>
                    <input type="number" min="1950" max="2040" class="form-control js-edu-grad" value="${escapeHtml(data.graduation_year || '')}" placeholder="2026" />
                </div>
            </div>
        `;
        div.querySelector('.js-remove-row').addEventListener('click', () => div.remove());
        return div;
    }

    function createSkillRow(data = {}) {
        const div = document.createElement('div');
        div.className = 'repeater-item js-skill-item';
        const categories = ['Technical', 'Frontend', 'Backend', 'Database', 'Cloud', 'Tools', 'Soft Skills'];
        const proficiencies = ['Beginner', 'Intermediate', 'Advanced', 'Expert'];

        const catOptions = categories.map((c) =>
            `<option value="${escapeHtml(c)}" ${(data.category || 'Technical') === c ? 'selected' : ''}>${escapeHtml(c)}</option>`
        ).join('');
        const profOptions = proficiencies.map((p) =>
            `<option value="${escapeHtml(p)}" ${(data.proficiency || 'Intermediate') === p ? 'selected' : ''}>${escapeHtml(p)}</option>`
        ).join('');

        div.innerHTML = `
            <div class="repeater-header">
                <span class="repeater-title">Skill</span>
                <button type="button" class="btn btn-danger btn-sm js-remove-row">Remove</button>
            </div>
            <div class="form-grid" style="grid-template-columns: 1.4fr 1fr 1fr;">
                <div class="form-group" style="margin-bottom: 0;">
                    <label class="form-label">Skill Name *</label>
                    <input type="text" class="form-control js-skill-name" value="${escapeHtml(data.skill_name || '')}" placeholder="e.g., PHP, MySQL, JavaScript" required />
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                    <label class="form-label">Category</label>
                    <select class="form-control js-skill-category">${catOptions}</select>
                </div>
                <div class="form-group" style="margin-bottom: 0;">
                    <label class="form-label">Proficiency</label>
                    <select class="form-control js-skill-proficiency">${profOptions}</select>
                </div>
            </div>
        `;
        div.querySelector('.js-remove-row').addEventListener('click', () => div.remove());
        return div;
    }

    function createProjectRow(data = {}) {
        const div = document.createElement('div');
        div.className = 'repeater-item js-project-item';
        div.innerHTML = `
            <div class="repeater-header">
                <span class="repeater-title">Project</span>
                <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                    <button type="button" class="btn btn-soft btn-sm js-ai-improve-project">Improve with AI</button>
                    <button type="button" class="btn btn-danger btn-sm js-remove-row">Remove</button>
                </div>
            </div>
            <div class="form-grid">
                <div class="form-group">
                    <label class="form-label">Project Title *</label>
                    <input type="text" class="form-control js-proj-title" value="${escapeHtml(data.project_title || '')}" placeholder="e.g., Online Library Management System" required />
                </div>
                <div class="form-group">
                    <label class="form-label">Technologies Used</label>
                    <input type="text" class="form-control js-proj-tech" value="${escapeHtml(data.technologies || '')}" placeholder="e.g., HTML5, CSS3, JavaScript, PHP, MySQL" />
                </div>
                <div class="form-group full-span" style="margin-bottom: 0;">
                    <label class="form-label">Description *</label>
                    <textarea class="form-control js-proj-desc" rows="3" placeholder="Describe what you built, your role, and how it works..." required>${escapeHtml(data.description || '')}</textarea>
                    <small class="js-proj-ai-note" style="color: var(--primary); margin-top: 4px; display: none;"></small>
                </div>
            </div>
        `;

        div.querySelector('.js-remove-row').addEventListener('click', () => div.remove());
        div.querySelector('.js-ai-improve-project').addEventListener('click', async (e) => {
            const btn = e.currentTarget;
            const title = div.querySelector('.js-proj-title').value.trim();
            const desc = div.querySelector('.js-proj-desc').value.trim();
            const tech = div.querySelector('.js-proj-tech').value.trim();
            const targetRole = document.getElementById('targetRole').value.trim();
            const noteEl = div.querySelector('.js-proj-ai-note');

            if (!title || !desc) {
                showAlert('resumeAlert', 'Enter a project title and description before asking AI to improve it.');
                return;
            }

            setButtonLoading(btn, true, 'Polishing...');
            try {
                const res = await apiRequest('ai/claude', {
                    method: 'POST',
                    body: {
                        action: 'improve_project',
                        project_title: title,
                        description: desc,
                        technologies: tech,
                        target_role: targetRole,
                    },
                });
                if (res.data && res.data.improved_description) {
                    div.querySelector('.js-proj-desc').value = res.data.improved_description;
                    noteEl.style.display = 'block';
                    noteEl.textContent = `AI Suggestion applied${res.data.notes ? ': ' + res.data.notes : ''} — please review for accuracy.`;
                }
            } catch (err) {
                const isOpt = err.data && err.data.code === 'AI_NOT_CONFIGURED';
                showAlert('resumeAlert', err.message || 'Unable to improve project description with AI.', isOpt ? 'info' : 'error');
            } finally {
                setButtonLoading(btn, false);
            }
        });

        return div;
    }

    function createExperienceRow(data = {}) {
        const div = document.createElement('div');
        div.className = 'repeater-item js-exp-item';
        div.innerHTML = `
            <div class="repeater-header">
                <span class="repeater-title">Experience / Internship</span>
                <button type="button" class="btn btn-danger btn-sm js-remove-row">Remove</button>
            </div>
            <div class="form-grid">
                <div class="form-group">
                    <label class="form-label">Company Name *</label>
                    <input type="text" class="form-control js-exp-company" value="${escapeHtml(data.company_name || '')}" placeholder="e.g., Acme Tech" required />
                </div>
                <div class="form-group">
                    <label class="form-label">Job Title *</label>
                    <input type="text" class="form-control js-exp-role" value="${escapeHtml(data.job_title || '')}" placeholder="e.g., Software Engineering Intern" required />
                </div>
                <div class="form-group full-span">
                    <label class="form-label">Duration *</label>
                    <input type="text" class="form-control js-exp-duration" value="${escapeHtml(data.duration || '')}" placeholder="e.g., Jun 2025 - Aug 2025" required />
                </div>
                <div class="form-group full-span" style="margin-bottom: 0;">
                    <label class="form-label">Description</label>
                    <textarea class="form-control js-exp-desc" rows="3" placeholder="Summarize your responsibilities and contributions...">${escapeHtml(data.description || '')}</textarea>
                </div>
            </div>
        `;
        div.querySelector('.js-remove-row').addEventListener('click', () => div.remove());
        return div;
    }

    function collectResumePayload() {
        const education = Array.from(document.querySelectorAll('.js-edu-item')).map((row) => ({
            institution: row.querySelector('.js-edu-institution').value.trim(),
            degree: row.querySelector('.js-edu-degree').value.trim(),
            field_of_study: row.querySelector('.js-edu-field').value.trim(),
            start_year: row.querySelector('.js-edu-start').value.trim(),
            graduation_year: row.querySelector('.js-edu-grad').value.trim(),
            grade: row.querySelector('.js-edu-grade').value.trim(),
        })).filter((e) => e.institution || e.degree || e.field_of_study);

        const skills = Array.from(document.querySelectorAll('.js-skill-item')).map((row) => ({
            skill_name: row.querySelector('.js-skill-name').value.trim(),
            category: row.querySelector('.js-skill-category').value,
            proficiency: row.querySelector('.js-skill-proficiency').value,
        })).filter((s) => s.skill_name);

        const projects = Array.from(document.querySelectorAll('.js-project-item')).map((row) => ({
            project_title: row.querySelector('.js-proj-title').value.trim(),
            technologies: row.querySelector('.js-proj-tech').value.trim(),
            description: row.querySelector('.js-proj-desc').value.trim(),
        })).filter((p) => p.project_title || p.description || p.technologies);

        const experience = Array.from(document.querySelectorAll('.js-exp-item')).map((row) => ({
            company_name: row.querySelector('.js-exp-company').value.trim(),
            job_title: row.querySelector('.js-exp-role').value.trim(),
            duration: row.querySelector('.js-exp-duration').value.trim(),
            description: row.querySelector('.js-exp-desc').value.trim(),
        })).filter((ex) => ex.company_name || ex.job_title || ex.duration || ex.description);

        return {
            resume_id: editingResumeId || undefined,
            resume_title: document.getElementById('resumeTitle').value.trim(),
            target_role: document.getElementById('targetRole').value.trim(),
            full_name: document.getElementById('fullName').value.trim(),
            email: document.getElementById('email').value.trim(),
            phone: document.getElementById('phone').value.trim(),
            location: document.getElementById('location').value.trim(),
            linkedin_url: document.getElementById('linkedinUrl').value.trim(),
            portfolio_url: document.getElementById('portfolioUrl').value.trim(),
            career_objective: document.getElementById('careerObjective').value.trim(),
            professional_summary: document.getElementById('professionalSummary').value.trim(),
            education,
            skills,
            projects,
            experience,
        };
    }

    async function saveResume(openPreviewAfter = false) {
        showAlert('resumeAlert', '');
        const payload = collectResumePayload();

        if (!payload.full_name || !payload.email || !payload.target_role) {
            showAlert('resumeAlert', 'Full name, email address, and target job role are required.');
            return;
        }

        const saveBtn = document.getElementById('saveResumeBtn');
        const previewBtn = document.getElementById('previewResumeBtn');
        const activeBtn = openPreviewAfter ? previewBtn : saveBtn;
        setButtonLoading(activeBtn, true, 'Saving...');

        try {
            const endpoint = editingResumeId ? `resumes/${editingResumeId}` : 'resumes';
            const method = editingResumeId ? 'PUT' : 'POST';
            const res = await apiRequest(endpoint, {
                method,
                body: payload,
            });
            const savedId = Number(res.resume_id || editingResumeId);
            editingResumeId = savedId;

            if (openPreviewAfter && savedId) {
                window.location.href = `resume-preview.html?id=${savedId}`;
                return;
            }

            if (savedId && !getQueryParam('id')) {
                window.history.replaceState({}, '', `create-resume.html?id=${savedId}`);
            }

            const titleEl = document.getElementById('builderPageTitle');
            if (titleEl) titleEl.textContent = 'Edit Resume';
            const delBtn = document.getElementById('deleteResumeBuilderBtn');
            if (delBtn) delBtn.classList.remove('hidden');

            showAlert('resumeAlert', 'Resume and all sections saved to MySQL successfully!', 'success');
        } catch (err) {
            showAlert('resumeAlert', err.message || 'Failed to save resume.');
        } finally {
            setButtonLoading(activeBtn, false);
        }
    }

    async function initResumeBuilder() {
        const form = document.getElementById('resumeBuilderForm');
        if (!form) return;

        const user = await requirePageAuth();
        if (!user) return;

        const eduContainer = document.getElementById('educationContainer');
        const skillsContainer = document.getElementById('skillsContainer');
        const projectsContainer = document.getElementById('projectsContainer');
        const expContainer = document.getElementById('experienceContainer');

        document.getElementById('addEducationBtn').addEventListener('click', () => {
            eduContainer.appendChild(createEducationRow());
        });
        document.getElementById('addSkillBtn').addEventListener('click', () => {
            skillsContainer.appendChild(createSkillRow());
        });
        document.getElementById('addProjectBtn').addEventListener('click', () => {
            projectsContainer.appendChild(createProjectRow());
        });
        document.getElementById('addExperienceBtn').addEventListener('click', () => {
            expContainer.appendChild(createExperienceRow());
        });

        // Generate AI Summary button (works with Claude AI or built-in free generator)
        const genSummaryBtn = document.getElementById('generateAiSummaryBtn');
        const features = getFeatures();
        if (genSummaryBtn && !features.claude_ai) {
            genSummaryBtn.textContent = 'Generate Summary (Built-in)';
            genSummaryBtn.dataset.originalHtml = genSummaryBtn.innerHTML;
        }
        genSummaryBtn.addEventListener('click', async (e) => {
            const btn = e.currentTarget;
            showAlert('resumeAlert', '');
            const payload = collectResumePayload();
            if (!payload.target_role) {
                showAlert('resumeAlert', 'Please enter your Target Job Role before generating an AI Summary.');
                return;
            }

            setButtonLoading(btn, true, 'Generating AI Summary...');
            try {
                const res = await apiRequest('ai/claude', {
                    method: 'POST',
                    body: {
                        action: 'generate_summary',
                        target_role: payload.target_role,
                        career_objective: payload.career_objective,
                        education: payload.education,
                        skills: payload.skills,
                        projects: payload.projects,
                        experience: payload.experience,
                    },
                });
                if (res.data) {
                    if (res.data.professional_summary) {
                        document.getElementById('professionalSummary').value = res.data.professional_summary;
                    }
                    if (res.data.career_objective && !document.getElementById('careerObjective').value.trim()) {
                        document.getElementById('careerObjective').value = res.data.career_objective;
                    }
                    const badge = document.getElementById('aiSummaryBadge');
                    if (badge) {
                        badge.textContent = res.provider === 'claude_ai' ? 'Claude AI Suggestion' : 'Built-in Summary Loaded';
                        badge.classList.remove('hidden');
                    }
                    showAlert('resumeAlert', 'Summary generated! Review and edit it so it accurately represents your background.', 'info');
                }
            } catch (err) {
                const isOpt = err.data && err.data.code === 'AI_NOT_CONFIGURED';
                showAlert('resumeAlert', err.message || 'Could not generate AI summary.', isOpt ? 'info' : 'error');
            } finally {
                setButtonLoading(btn, false);
            }
        });

        form.addEventListener('submit', (e) => {
            e.preventDefault();
            saveResume(false);
        });

        document.getElementById('previewResumeBtn').addEventListener('click', () => {
            saveResume(true);
        });

        const deleteBuilderBtn = document.getElementById('deleteResumeBuilderBtn');
        if (deleteBuilderBtn) {
            deleteBuilderBtn.addEventListener('click', async () => {
                if (!editingResumeId) return;
                if (!window.confirm('Delete this resume permanently?')) return;
                setButtonLoading(deleteBuilderBtn, true, 'Deleting...');
                try {
                    await apiRequest(`resumes/${editingResumeId}`, {
                        method: 'DELETE',
                        body: {},
                    });
                    window.location.href = 'dashboard.html';
                } catch (err) {
                    showAlert('resumeAlert', err.message || 'Failed to delete resume.');
                    setButtonLoading(deleteBuilderBtn, false);
                }
            });
        }

        // Enforce 1 resume per account: load existing resume automatically if ?id= omitted
        let idParam = Number(getQueryParam('id') || 0);
        if (!idParam) {
            try {
                const listRes = await apiRequest('resumes', { method: 'GET' });
                if (Array.isArray(listRes.resumes) && listRes.resumes.length > 0) {
                    idParam = Number(listRes.resumes[0].resume_id);
                    window.history.replaceState({}, '', `create-resume.html?id=${idParam}`);
                    showAlert('resumeAlert', 'Only one resume is allowed per account. Your saved resume is loaded below for editing.', 'info');
                }
            } catch (err) {
                // Non-blocking fallback
            }
        }

        // Load saved profile skills for quick-pick
        try {
            const prof = await apiRequest('profile', { method: 'GET' });
            const savedSkillsBar = document.getElementById('savedSkillsQuickPick');
            if (savedSkillsBar && Array.isArray(prof.skills) && prof.skills.length) {
                savedSkillsBar.innerHTML = prof.skills.map((s) => `
                    <button type="button" class="skill-chip js-quick-skill"
                        data-name="${escapeHtml(s.skill_name)}"
                        data-category="${escapeHtml(s.category)}"
                        data-proficiency="${escapeHtml(s.proficiency)}"
                        style="cursor: pointer;">
                        + ${escapeHtml(s.skill_name)}
                    </button>
                `).join('');
                savedSkillsBar.querySelectorAll('.js-quick-skill').forEach((chip) => {
                    chip.addEventListener('click', () => {
                        skillsContainer.appendChild(createSkillRow({
                            skill_name: chip.dataset.name,
                            category: chip.dataset.category,
                            proficiency: chip.dataset.proficiency,
                        }));
                    });
                });
            }

            // Pre-fill personal details if creating new resume
            if (!idParam && prof.profile) {
                document.getElementById('fullName').value = prof.profile.full_name || '';
                document.getElementById('email').value = prof.profile.email || '';
                document.getElementById('phone').value = prof.profile.phone || '';
                document.getElementById('location').value = prof.profile.location || '';
                document.getElementById('linkedinUrl').value = prof.profile.linkedin_url || '';
                document.getElementById('portfolioUrl').value = prof.profile.portfolio_url || '';
            }
        } catch (err) {
            // Non-blocking
        }

        // Load existing resume if ?id= is present or user already has 1 resume
        if (idParam > 0) {
            editingResumeId = idParam;
            const titleEl = document.getElementById('builderPageTitle');
            if (titleEl) titleEl.textContent = 'Edit Resume';
            const delBtn = document.getElementById('deleteResumeBuilderBtn');
            if (delBtn) delBtn.classList.remove('hidden');

            try {
                const res = await apiRequest(`resumes/${idParam}`, { method: 'GET' });
                const r = res.resume;
                document.getElementById('resumeTitle').value = r.resume_title || '';
                document.getElementById('targetRole').value = r.target_role || '';
                document.getElementById('fullName').value = r.full_name || '';
                document.getElementById('email').value = r.email || '';
                document.getElementById('phone').value = r.phone || '';
                document.getElementById('location').value = r.location || '';
                document.getElementById('linkedinUrl').value = r.linkedin_url || '';
                document.getElementById('portfolioUrl').value = r.portfolio_url || '';
                document.getElementById('careerObjective').value = r.career_objective || '';
                document.getElementById('professionalSummary').value = r.professional_summary || '';

                (r.education || []).forEach((item) => eduContainer.appendChild(createEducationRow(item)));
                (r.skills || []).forEach((item) => skillsContainer.appendChild(createSkillRow(item)));
                (r.projects || []).forEach((item) => projectsContainer.appendChild(createProjectRow(item)));
                (r.experience || []).forEach((item) => expContainer.appendChild(createExperienceRow(item)));
            } catch (err) {
                showAlert('resumeAlert', err.message || 'Unable to load requested resume.');
            }
        }

        if (!eduContainer.children.length) eduContainer.appendChild(createEducationRow());
        if (!skillsContainer.children.length) skillsContainer.appendChild(createSkillRow());
        if (!projectsContainer.children.length) projectsContainer.appendChild(createProjectRow());
    }

    // ========================================================================
    // RESUME PREVIEW (resume-preview.html)
    // ========================================================================

    let activePreviewResume = null;

    function renderResumeSheet(r) {
        const sheet = document.getElementById('resumeSheet');
        if (!sheet) return;

        const contactItems = [
            r.email ? `<span>${escapeHtml(r.email)}</span>` : '',
            r.phone ? `<span>${escapeHtml(r.phone)}</span>` : '',
            r.location ? `<span>${escapeHtml(r.location)}</span>` : '',
            r.linkedin_url ? `<a href="${escapeHtml(r.linkedin_url)}" target="_blank" rel="noopener noreferrer">LinkedIn</a>` : '',
            r.portfolio_url ? `<a href="${escapeHtml(r.portfolio_url)}" target="_blank" rel="noopener noreferrer">Portfolio</a>` : '',
        ].filter(Boolean).join(' &bull; ');

        const eduHtml = (r.education || []).length
            ? `<section class="resume-section">
                <h2 class="resume-section-title">Education</h2>
                ${r.education.map((ed) => `
                    <div class="resume-entry">
                        <div class="resume-entry-top">
                            <span class="resume-entry-title">${escapeHtml(ed.degree)} in ${escapeHtml(ed.field_of_study)}</span>
                            <span class="resume-entry-meta">${escapeHtml(ed.start_year || '')}${ed.start_year && ed.graduation_year ? ' – ' : ''}${escapeHtml(ed.graduation_year || '')}</span>
                        </div>
                        <div class="resume-entry-sub">
                            ${escapeHtml(ed.institution)}${ed.grade ? ` &bull; Grade: ${escapeHtml(ed.grade)}` : ''}
                        </div>
                    </div>
                `).join('')}
               </section>`
            : '';

        const skillsHtml = (r.skills || []).length
            ? `<section class="resume-section">
                <h2 class="resume-section-title">Skills</h2>
                <div class="skill-chip-grid">
                    ${r.skills.map((sk) => `
                        <span class="skill-chip">
                            <strong>${escapeHtml(sk.skill_name)}</strong>
                            <span style="color: var(--text-muted); font-size: 0.78rem;">(${escapeHtml(sk.proficiency)})</span>
                        </span>
                    `).join('')}
                </div>
               </section>`
            : '';

        const projectsHtml = (r.projects || []).length
            ? `<section class="resume-section">
                <h2 class="resume-section-title">Projects</h2>
                ${r.projects.map((p) => `
                    <div class="resume-entry">
                        <div class="resume-entry-top">
                            <span class="resume-entry-title">${escapeHtml(p.project_title)}</span>
                            ${p.technologies ? `<span class="resume-entry-meta">${escapeHtml(p.technologies)}</span>` : ''}
                        </div>
                        <p class="resume-entry-desc">${escapeHtml(p.description)}</p>
                    </div>
                `).join('')}
               </section>`
            : '';

        const expHtml = (r.experience || []).length
            ? `<section class="resume-section">
                <h2 class="resume-section-title">Experience</h2>
                ${r.experience.map((ex) => `
                    <div class="resume-entry">
                        <div class="resume-entry-top">
                            <span class="resume-entry-title">${escapeHtml(ex.job_title)} — ${escapeHtml(ex.company_name)}</span>
                            <span class="resume-entry-meta">${escapeHtml(ex.duration)}</span>
                        </div>
                        ${ex.description ? `<p class="resume-entry-desc">${escapeHtml(ex.description)}</p>` : ''}
                    </div>
                `).join('')}
               </section>`
            : '';

        const summaryText = r.professional_summary || r.career_objective || '';
        const summaryHtml = summaryText
            ? `<section class="resume-section">
                <h2 class="resume-section-title">Professional Summary</h2>
                <p class="resume-entry-desc" style="margin-top: 0;">${escapeHtml(summaryText)}</p>
                ${r.professional_summary && r.career_objective ? `<p class="resume-entry-desc" style="margin-top: 8px; color: var(--text-secondary);"><strong>Career Objective:</strong> ${escapeHtml(r.career_objective)}</p>` : ''}
               </section>`
            : '';

        sheet.innerHTML = `
            <div class="resume-sheet-header">
                <div class="resume-sheet-name">${escapeHtml(r.full_name)}</div>
                <div class="resume-sheet-role">${escapeHtml(r.target_role)}</div>
                <div class="resume-sheet-contact">${contactItems}</div>
            </div>
            ${summaryHtml}
            ${skillsHtml}
            ${expHtml}
            ${projectsHtml}
            ${eduHtml}
        `;
    }

    async function loadPreviewResume(resumeId) {
        try {
            const res = await apiRequest(`resumes/${resumeId}`, { method: 'GET' });
            activePreviewResume = res.resume;
            renderResumeSheet(activePreviewResume);

            const editLink = document.getElementById('editResumeLink');
            if (editLink) {
                editLink.href = `create-resume.html?id=${Number(activePreviewResume.resume_id)}`;
            }
            const titleInput = document.getElementById('previewResumeTitle');
            if (titleInput) {
                titleInput.value = activePreviewResume.resume_title || '';
            }
        } catch (err) {
            showAlert('previewAlert', err.message || 'Unable to load resume preview.');
        }
    }

    async function initResumePreview() {
        const container = document.getElementById('resumePreviewContainer');
        if (!container) return;

        const user = await requirePageAuth();
        if (!user) return;

        const selectEl = document.getElementById('resumeSelector');
        const requestedId = Number(getQueryParam('id') || 0);

        try {
            const listRes = await apiRequest('resumes', { method: 'GET' });
            const resumes = listRes.resumes || [];

            if (!resumes.length) {
                document.getElementById('resumeSheet').innerHTML = `
                    <div style="text-align: center; padding: 40px 20px;">
                        <h2 style="margin-bottom: 10px;">No Resumes Found</h2>
                        <p style="color: var(--text-muted); margin-bottom: 18px;">Create your first resume to preview and export it as PDF.</p>
                        <a href="create-resume.html" class="btn btn-primary">Create Resume</a>
                    </div>`;
                return;
            }

            selectEl.innerHTML = resumes.map((r) =>
                `<option value="${Number(r.resume_id)}">${escapeHtml(r.resume_title)} (${escapeHtml(r.target_role)})</option>`
            ).join('');

            const initialId = requestedId && resumes.some((r) => Number(r.resume_id) === requestedId)
                ? requestedId
                : Number(resumes[0].resume_id);

            selectEl.value = String(initialId);
            await loadPreviewResume(initialId);

            selectEl.addEventListener('change', async () => {
                const nextId = Number(selectEl.value);
                window.history.replaceState({}, '', `resume-preview.html?id=${nextId}`);
                await loadPreviewResume(nextId);
            });
        } catch (err) {
            showAlert('previewAlert', err.message || 'Failed to load resumes.');
        }

        // Save button on preview (persists updated title or triggers save confirmation)
        document.getElementById('previewSaveBtn').addEventListener('click', async (e) => {
            if (!activePreviewResume) return;
            const btn = e.currentTarget;
            const newTitle = document.getElementById('previewResumeTitle').value.trim() || activePreviewResume.resume_title;

            setButtonLoading(btn, true, 'Saving...');
            try {
                await apiRequest(`resumes/${activePreviewResume.resume_id}`, {
                    method: 'PUT',
                    body: {
                        resume_id: activePreviewResume.resume_id,
                        resume_title: newTitle,
                        full_name: activePreviewResume.full_name,
                        email: activePreviewResume.email,
                        phone: activePreviewResume.phone || '',
                        location: activePreviewResume.location || '',
                        linkedin_url: activePreviewResume.linkedin_url || '',
                        portfolio_url: activePreviewResume.portfolio_url || '',
                        target_role: activePreviewResume.target_role,
                        career_objective: activePreviewResume.career_objective || '',
                        professional_summary: activePreviewResume.professional_summary || '',
                    },
                });
                activePreviewResume.resume_title = newTitle;
                showAlert('previewAlert', 'Resume saved to MySQL successfully.', 'success');
            } catch (err) {
                showAlert('previewAlert', err.message || 'Failed to save resume.');
            } finally {
                setButtonLoading(btn, false);
            }
        });

        document.getElementById('printResumeBtn').addEventListener('click', () => {
            window.print();
        });

        document.getElementById('downloadPdfBtn').addEventListener('click', async (e) => {
            const btn = e.currentTarget;
            const sheet = document.getElementById('resumeSheet');
            if (!activePreviewResume || !sheet) return;

            if (typeof window.html2pdf === 'function') {
                setButtonLoading(btn, true, 'Generating PDF...');
                try {
                    const safeName = (activePreviewResume.resume_title || 'SkillLoop_Resume').replace(/[^\w\-]+/g, '_');
                    await window.html2pdf().set({
                        margin: [10, 10, 10, 10],
                        filename: `${safeName}.pdf`,
                        image: { type: 'jpeg', quality: 0.98 },
                        html2canvas: { scale: 2, useCORS: true },
                        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
                    }).from(sheet).save();
                } catch (err) {
                    window.print();
                } finally {
                    setButtonLoading(btn, false);
                }
            } else {
                // Fallback to browser Save as PDF print dialog if html2pdf CDN is offline
                window.print();
            }
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        initResumeBuilder();
        initResumePreview();
    });
})();
