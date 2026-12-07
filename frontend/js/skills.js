/**
 * Skill Loop - Visual Learning Roadmap, Study Plan, Learning Tracker & Job Opportunities
 * Written with simple, readable functions so every step is easy to follow.
 */

(function () {
    'use strict';

    const { apiRequest, requirePageAuth, escapeHtml, showAlert, setButtonLoading } = window.SkillLoopAPI;

    const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB
    let activeUserId = 0;

    // Platform colors for the branching roadmap cards and SVG lines
    function getPlatformColor(platformName) {
        const name = String(platformName || '').toLowerCase();
        if (name.includes('coursera')) return '#2563eb';
        if (name.includes('edx')) return '#0d9488';
        if (name.includes('udemy')) return '#9333ea';
        if (name.includes('youtube')) return '#dc2626';
        return '#10b981';
    }

    // Save a skill to the user's MySQL profile
    async function saveSkillToTracker(skillName, category, btn) {
        if (btn) setButtonLoading(btn, true, 'Saving...');
        try {
            await apiRequest('skills', {
                method: 'POST',
                body: {
                    skill_name: skillName,
                    category: category || 'Technical',
                    proficiency: 'Beginner',
                },
            });
            if (btn) {
                btn.textContent = 'Tracked in MySQL';
                btn.disabled = true;
            }
            if (document.getElementById('savedSkillsTableBody')) {
                await loadSavedSkills();
            }
            showAlert(
                document.getElementById('skillsAlert') ? 'skillsAlert' : 'improveAlert',
                `Added "${skillName}" to your Learning Tracker.`,
                'success'
            );
        } catch (err) {
            if (btn) setButtonLoading(btn, false);
            const alertId = document.getElementById('skillsAlert') ? 'skillsAlert' : 'improveAlert';
            showAlert(alertId, err.message || 'Unable to save skill.');
        }
    }

    // Draw smooth curved SVG lines connecting the match circle -> skills -> courses
    function drawTreeConnectors(canvasEl) {
        if (!canvasEl) return;
        const svg = canvasEl.querySelector('.tree-svg');
        const rootCircle = canvasEl.querySelector('.match-circle');
        if (!svg || !rootCircle) return;

        // Clear old SVG lines
        svg.innerHTML = '';

        const canvasRect = canvasEl.getBoundingClientRect();
        if (canvasRect.width === 0 || canvasRect.height === 0) return;

        svg.setAttribute('viewBox', `0 0 ${canvasRect.width} ${canvasRect.height}`);

        const rootRect = rootCircle.getBoundingClientRect();
        const rootX = rootRect.right - canvasRect.left;
        const rootY = rootRect.top + rootRect.height / 2 - canvasRect.top;

        const skillButtons = canvasEl.querySelectorAll('.tree-skill-node');
        const courseGroups = canvasEl.querySelectorAll('.tree-course-group');

        for (let i = 0; i < skillButtons.length; i++) {
            const skillEl = skillButtons[i];
            const skillRect = skillEl.getBoundingClientRect();
            const skillLeftX = skillRect.left - canvasRect.left;
            const skillRightX = skillRect.right - canvasRect.left;
            const skillMidY = skillRect.top + skillRect.height / 2 - canvasRect.top;

            // Curve 1: From Match Circle to Skill Pill (clean indigo)
            const ctrl1X = rootX + (skillLeftX - rootX) * 0.5;
            const path1 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path1.setAttribute(
                'd',
                `M ${rootX} ${rootY} C ${ctrl1X} ${rootY}, ${ctrl1X} ${skillMidY}, ${skillLeftX} ${skillMidY}`
            );
            path1.setAttribute('fill', 'none');
            path1.setAttribute('stroke', '#6366f1');
            path1.setAttribute('stroke-width', '2.4');
            path1.setAttribute('stroke-opacity', '0.65');
            svg.appendChild(path1);

            // Curve 2: From Skill Pill to Each Course Card
            const group = courseGroups[i];
            if (!group) continue;
            const courseCards = group.querySelectorAll('.tree-course-card');

            for (let j = 0; j < courseCards.length; j++) {
                const cardEl = courseCards[j];
                const cardRect = cardEl.getBoundingClientRect();
                const cardLeftX = cardRect.left - canvasRect.left;
                const cardMidY = cardRect.top + cardRect.height / 2 - canvasRect.top;
                const ctrl2X = skillRightX + (cardLeftX - skillRightX) * 0.5;
                const color = cardEl.dataset.color || '#2563eb';

                const path2 = document.createElementNS('http://www.w3.org/2000/svg', 'path');
                path2.setAttribute(
                    'd',
                    `M ${skillRightX} ${skillMidY} C ${ctrl2X} ${skillMidY}, ${ctrl2X} ${cardMidY}, ${cardLeftX} ${cardMidY}`
                );
                path2.setAttribute('fill', 'none');
                path2.setAttribute('stroke', color);
                path2.setAttribute('stroke-width', '2');
                path2.setAttribute('stroke-opacity', '0.55');
                svg.appendChild(path2);
            }
        }
    }

    // Render the dark-emerald visual branching tree matching the reference design
    function renderRoadmapTree(containerId, options) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const matchPercent = Number(options.matchPercent || 0);
        const summaryText = options.summaryText || '';
        const skillsFound = Array.isArray(options.skillsFound) ? options.skillsFound : [];
        const branches = Array.isArray(options.branches) ? options.branches : [];

        let foundHtml = '<span class="found-skill-pill">Add skills or upload a resume to see detected skills</span>';
        if (skillsFound.length > 0) {
            foundHtml = '';
            for (let i = 0; i < skillsFound.length; i++) {
                foundHtml += `<span class="found-skill-pill">${escapeHtml(skillsFound[i])}</span>`;
            }
        }

        let skillPillsHtml = '';
        let courseGroupsHtml = '';

        for (let i = 0; i < branches.length; i++) {
            const branch = branches[i];
            skillPillsHtml += `
                <button type="button" class="tree-skill-node js-track-branch-skill" data-skill="${escapeHtml(branch.skill_name)}" title="Click to add to your Learning Tracker">
                    ${escapeHtml(branch.skill_name)}
                </button>
            `;

            const courses = Array.isArray(branch.courses) ? branch.courses : [];
            let cardsHtml = '';
            for (let j = 0; j < courses.length; j++) {
                const c = courses[j];
                const color = getPlatformColor(c.platform);
                cardsHtml += `
                    <a href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer"
                       class="tree-course-card" data-color="${color}" style="border-color: ${color};">
                        <span class="tree-course-dot" style="background: ${color};"></span>
                        <div>
                            <div class="tree-course-title">${escapeHtml(c.title)}</div>
                            <div class="tree-course-platform">${escapeHtml(c.platform)} &bull; ${escapeHtml(c.type || 'Course')}</div>
                        </div>
                    </a>
                `;
            }
            courseGroupsHtml += `<div class="tree-course-group">${cardsHtml}</div>`;
        }

        container.classList.remove('hidden');
        container.innerHTML = `
            <div class="roadmap-dark-board">
                <h2 style="font-size: 1.55rem; font-weight: 800;">Your match: ${matchPercent}%</h2>
                <p class="roadmap-summary-text">${escapeHtml(summaryText)}</p>

                <div style="margin-top: 16px; font-size: 0.85rem; color: var(--text-muted); font-weight: 600;">Skills found</div>
                <div class="found-skills-row">${foundHtml}</div>

                <h3 style="font-size: 1.15rem; margin-bottom: 14px;">Your learning roadmap</h3>
                <div class="tree-canvas">
                    <svg class="tree-svg" aria-hidden="true"></svg>
                    <div class="tree-grid">
                        <div class="tree-root-col">
                            <div class="match-circle">
                                <span class="match-circle-num">${matchPercent}%</span>
                                <span class="match-circle-label">match</span>
                            </div>
                        </div>
                        <div class="tree-skills-col">${skillPillsHtml}</div>
                        <div class="tree-courses-col">${courseGroupsHtml}</div>
                    </div>
                </div>
                <p style="font-size: 0.82rem; color: var(--text-muted); margin-top: 12px;">
                    Tip: Click any skill pill to add it to your MySQL Learning Tracker, or click any course card to open it directly.
                </p>
            </div>
        `;

        // Allow clicking green pills to save the skill to MySQL tracker
        const pills = container.querySelectorAll('.js-track-branch-skill');
        for (let i = 0; i < pills.length; i++) {
            pills[i].addEventListener('click', function () {
                saveSkillToTracker(this.dataset.skill, 'Technical', this);
            });
        }

        // Draw SVG curves after layout paints
        const canvasEl = container.querySelector('.tree-canvas');
        requestAnimationFrame(function () {
            drawTreeConnectors(canvasEl);
        });
        window.addEventListener('resize', function () {
            drawTreeConnectors(canvasEl);
        });
    }

    // Render 4-Week Study Plan with checkboxes persisted in MySQL
    async function renderStudyPlan(planItems, listId, badgeId, barId) {
        const listEl = document.getElementById(listId);
        const badgeEl = document.getElementById(badgeId);
        const barEl = document.getElementById(barId);
        if (!listEl) return;

        let completedMap = {};
        try {
            const progRes = await apiRequest('roadmap/progress', { method: 'GET' });
            completedMap = progRes.progress || {};
        } catch (e) {
            completedMap = {};
        }

        function updateProgressBar() {
            let doneCount = 0;
            for (let i = 0; i < planItems.length; i++) {
                if (completedMap[planItems[i].week]) {
                    doneCount += 1;
                }
            }
            const pct = planItems.length ? Math.round((doneCount / planItems.length) * 100) : 0;
            if (badgeEl) badgeEl.textContent = `${pct}% Done`;
            if (barEl) barEl.style.width = `${pct}%`;
        }

        let html = '';
        for (let i = 0; i < planItems.length; i++) {
            const item = planItems[i];
            const isChecked = Boolean(completedMap[item.week]);
            html += `
                <label class="plan-item ${isChecked ? 'completed' : ''}" style="cursor: pointer;">
                    <input type="checkbox" class="js-plan-check" data-week="${escapeHtml(item.week)}" ${isChecked ? 'checked' : ''}
                           style="margin-top: 4px; width: 18px; height: 18px; accent-color: var(--success);" />
                    <div>
                        <div style="font-weight: 700; font-size: 0.94rem;">
                            <span style="color: var(--primary);">${escapeHtml(item.week)}:</span> ${escapeHtml(item.title)}
                        </div>
                        <div style="font-size: 0.86rem; color: var(--text-secondary); margin-top: 2px;">${escapeHtml(item.goal)}</div>
                    </div>
                </label>
            `;
        }
        listEl.innerHTML = html;
        updateProgressBar();

        const boxes = listEl.querySelectorAll('.js-plan-check');
        for (let i = 0; i < boxes.length; i++) {
            boxes[i].addEventListener('change', async function () {
                const week = this.dataset.week;
                const checked = this.checked;
                completedMap[week] = checked;
                this.closest('.plan-item').classList.toggle('completed', checked);
                updateProgressBar();
                try {
                    await apiRequest('roadmap/progress', {
                        method: 'POST',
                        body: { week_key: week, completed: checked },
                    });
                } catch (e) {
                    // Keep UI responsive; server error surfaces on alert if present
                }
            });
        }
    }

    // Load roadmap data from backend and render tree + study plan
    async function loadRoadmapAndPlan(skillNames, targetRole, summaryOverride) {
        try {
            const params = new URLSearchParams();
            if (skillNames && skillNames.length) params.set('skills', skillNames.join(','));
            if (targetRole) params.set('role', targetRole);

            const res = await apiRequest(`roadmap?${params.toString()}`, { method: 'GET' });
            const roadmap = res.roadmap || {};

            const summary = summaryOverride ||
                `Role target: ${roadmap.target_role || targetRole}. Complete the roadmap skills below to increase your match score.`;

            renderRoadmapTree('roadmapTreeSection', {
                matchPercent: roadmap.match_percent || 0,
                summaryText: summary,
                skillsFound: roadmap.skills_found || [],
                branches: roadmap.branches || [],
            });

            const planCard = document.getElementById('studyPlanCard');
            if (planCard) planCard.classList.remove('hidden');

            await renderStudyPlan(
                roadmap.study_plan || [],
                'studyPlanList',
                'studyPlanProgressBadge',
                'studyPlanProgressBar'
            );
        } catch (err) {
            showAlert('skillsAlert', err.message || 'Unable to load learning roadmap.');
        }
    }

    // Load Job Opportunities matched to the user's saved MySQL skills
    async function loadJobOpportunities(targetRole, containerId) {
        const grid = document.getElementById(containerId);
        if (!grid) return;

        const sectionCard = document.getElementById('jobsSectionCard');
        const headingEl = document.getElementById('jobsRoleHeading');
        if (containerId === 'jobOpportunitiesGrid' && sectionCard) {
            sectionCard.classList.remove('hidden');
            if (headingEl && targetRole) {
                headingEl.textContent = targetRole;
            }
        }

        try {
            const qs = targetRole ? `?role=${encodeURIComponent(targetRole)}` : '';
            const res = await apiRequest(`jobs${qs}`, { method: 'GET' });
            const opportunities = res.opportunities || [];

            if (!opportunities.length) {
                grid.innerHTML = '<p style="color: var(--text-muted);">Add skills to see matched job opportunities.</p>';
                return;
            }

            let html = '';
            for (let i = 0; i < opportunities.length; i++) {
                const job = opportunities[i];
                let linksHtml = '';
                const links = job.apply_links || [];
                for (let j = 0; j < links.length; j++) {
                    linksHtml += `
                        <a href="${escapeHtml(links[j].url)}" target="_blank" rel="noopener noreferrer" class="course-pill">
                            <span>${escapeHtml(links[j].platform)}</span>
                            <span aria-hidden="true">&nearr;</span>
                        </a>
                    `;
                }

                const matchedText = (job.matched_skills || []).join(', ');
                const addText = (job.skills_to_add || []).slice(0, 4).join(', ');

                html += `
                    <article class="repeater-item" style="margin-bottom: 0; display: flex; flex-direction: column; gap: 8px;">
                        <div style="display: flex; justify-content: space-between; align-items: start; gap: 10px;">
                            <div>
                                <h3 style="font-size: 1.02rem;">${escapeHtml(job.title)}</h3>
                                <p style="font-size: 0.82rem; color: var(--primary); font-weight: 600; margin-top: 2px;">
                                    ${escapeHtml(job.level)} &bull; ${escapeHtml(job.work_type)}
                                </p>
                            </div>
                            <span class="badge ${job.match_percent >= 60 ? 'badge-success' : 'badge-warning'}">${Number(job.match_percent || 0)}% Match</span>
                        </div>
                        <div class="match-bar-track">
                            <div class="match-bar-fill" style="width: ${Math.max(8, Number(job.match_percent || 0))}%;"></div>
                        </div>
                        <p style="font-size: 0.88rem; color: var(--text-secondary);">${escapeHtml(job.summary)}</p>
                        ${matchedText ? `<div style="font-size: 0.8rem; color: var(--success); font-weight: 600;">Matched: ${escapeHtml(matchedText)}</div>` : ''}
                        ${addText ? `<div style="font-size: 0.8rem; color: var(--text-muted);"><strong>Learn next:</strong> ${escapeHtml(addText)}</div>` : ''}
                        <div class="course-pill-row" style="margin-top: auto; padding-top: 6px;">${linksHtml}</div>
                    </article>
                `;
            }
            grid.innerHTML = html;
        } catch (err) {
            grid.innerHTML = `<div class="alert alert-error" style="margin-bottom: 0;">${escapeHtml(err.message || 'Unable to load job opportunities.')}</div>`;
        }
    }

    // Load & manage tracked skills in MySQL (Learning Tracker table)
    async function loadSavedSkills() {
        const tbody = document.getElementById('savedSkillsTableBody');
        const badge = document.getElementById('trackerSummaryBadge');
        if (!tbody) return [];

        const stageLabels = [
            { value: 'Beginner', label: 'Beginner (To Learn)' },
            { value: 'Intermediate', label: 'Intermediate (Practicing)' },
            { value: 'Advanced', label: 'Advanced (Project Built)' },
            { value: 'Expert', label: 'Expert (Job Ready)' },
        ];

        try {
            const res = await apiRequest('skills', { method: 'GET' });
            const skills = res.skills || [];
            if (badge) badge.textContent = `${skills.length} Tracked`;

            if (!skills.length) {
                tbody.innerHTML = '<tr><td colspan="3" style="text-align: center; color: var(--text-muted); padding: 18px;">No skills tracked yet. Click any green pill on the roadmap or add one above.</td></tr>';
                return [];
            }

            let rowsHtml = '';
            for (let i = 0; i < skills.length; i++) {
                const s = skills[i];
                let optsHtml = '';
                for (let j = 0; j < stageLabels.length; j++) {
                    const st = stageLabels[j];
                    const selected = s.proficiency === st.value ? 'selected' : '';
                    optsHtml += `<option value="${st.value}" ${selected}>${st.label}</option>`;
                }

                rowsHtml += `
                    <tr data-skill-id="${Number(s.skill_id)}">
                        <td style="padding: 10px 8px;">
                            <div style="font-weight: 600;">${escapeHtml(s.skill_name)}</div>
                            <span style="font-size: 0.76rem; color: var(--text-muted);">${escapeHtml(s.category)}</span>
                        </td>
                        <td style="padding: 10px 8px;">
                            <select class="form-control js-inline-prof" data-id="${Number(s.skill_id)}" data-name="${escapeHtml(s.skill_name)}" data-category="${escapeHtml(s.category)}" style="padding: 6px 10px;">
                                ${optsHtml}
                            </select>
                        </td>
                        <td style="padding: 10px 8px; text-align: right;">
                            <button type="button" class="btn btn-danger btn-sm js-del-skill" data-id="${Number(s.skill_id)}">Remove</button>
                        </td>
                    </tr>
                `;
            }
            tbody.innerHTML = rowsHtml;

            const selects = tbody.querySelectorAll('.js-inline-prof');
            for (let i = 0; i < selects.length; i++) {
                selects[i].addEventListener('change', async function () {
                    try {
                        await apiRequest(`skills/${Number(this.dataset.id)}`, {
                            method: 'PUT',
                            body: {
                                skill_name: this.dataset.name,
                                category: this.dataset.category,
                                proficiency: this.value,
                            },
                        });
                        showAlert('skillsAlert', `Updated learning stage for ${this.dataset.name}.`, 'success');
                    } catch (err) {
                        showAlert('skillsAlert', err.message || 'Failed to update skill.');
                    }
                });
            }

            const delBtns = tbody.querySelectorAll('.js-del-skill');
            for (let i = 0; i < delBtns.length; i++) {
                delBtns[i].addEventListener('click', async function () {
                    this.disabled = true;
                    try {
                        await apiRequest(`skills/${Number(this.dataset.id)}`, {
                            method: 'DELETE',
                            body: {},
                        });
                        showAlert('skillsAlert', 'Skill removed from tracker.', 'success');
                        await loadSavedSkills();
                        const currentRole = document.getElementById('targetJobRole').value.trim();
                        if (currentRole) {
                            await loadJobOpportunities(currentRole, 'jobOpportunitiesGrid');
                        }
                    } catch (err) {
                        showAlert('skillsAlert', err.message || 'Failed to remove skill.');
                        this.disabled = false;
                    }
                });
            }

            return skills;
        } catch (err) {
            showAlert('skillsAlert', err.message || 'Failed to load tracked skills.');
            return [];
        }
    }

    // Initialize skills.html (Roadmap, Learning Tracker, Study Plan & Jobs)
    async function initSkillsPage() {
        const aiForm = document.getElementById('skillRecommendForm');
        if (!aiForm) return;

        const user = await requirePageAuth();
        if (!user) return;
        activeUserId = Number(user.user_id || 0);

        await loadSavedSkills();

        // Only auto-show roadmap & jobs if user navigated with ?q=...; otherwise wait until they search a Target Job Role!
        const initialTopic = new URLSearchParams(window.location.search).get('q');
        if (initialTopic && initialTopic.trim()) {
            document.getElementById('targetJobRole').value = initialTopic.trim();
            await loadRoadmapAndPlan([initialTopic.trim()], initialTopic.trim());
            await loadJobOpportunities(initialTopic.trim(), 'jobOpportunitiesGrid');
        }

        // Add skill to tracker form
        const addForm = document.getElementById('addManualSkillForm');
        addForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            showAlert('skillsAlert', '');
            const name = document.getElementById('newSkillName').value.trim();
            const category = document.getElementById('newSkillCategory').value;
            const btn = document.getElementById('addManualSkillBtn');

            if (!name) {
                showAlert('skillsAlert', 'Please enter a skill name.');
                return;
            }

            setButtonLoading(btn, true, 'Adding...');
            try {
                await apiRequest('skills', {
                    method: 'POST',
                    body: { skill_name: name, category, proficiency: 'Beginner' },
                });
                document.getElementById('newSkillName').value = '';
                showAlert('skillsAlert', `Added "${name}" to your Learning Tracker.`, 'success');
                await loadSavedSkills();
                const currentRole = document.getElementById('targetJobRole').value.trim();
                if (currentRole) {
                    await loadRoadmapAndPlan([], currentRole);
                    await loadJobOpportunities(currentRole, 'jobOpportunitiesGrid');
                }
            } catch (err) {
                showAlert('skillsAlert', err.message || 'Unable to add skill.');
            } finally {
                setButtonLoading(btn, false);
            }
        });

        // Target Role Roadmap & Plan generator
        aiForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            showAlert('skillsAlert', '');
            const targetRole = document.getElementById('targetJobRole').value.trim();
            const btn = document.getElementById('analyzeSkillsBtn');

            if (!targetRole) {
                showAlert('skillsAlert', 'Please enter your desired job role.');
                return;
            }

            setButtonLoading(btn, true, 'Building Roadmap...');
            try {
                const res = await apiRequest('ai/claude', {
                    method: 'POST',
                    body: { action: 'recommend_skills', target_role: targetRole },
                });
                const rec = res.recommendations || {};
                const missing = Array.isArray(rec.missing_skills) ? rec.missing_skills : [];
                const recommended = Array.isArray(rec.recommended_skills) ? rec.recommended_skills : [];
                const nextSkills = [];
                for (let i = 0; i < missing.length; i++) nextSkills.push(missing[i].skill_name);
                for (let i = 0; i < recommended.length; i++) nextSkills.push(recommended[i].skill_name);

                await loadRoadmapAndPlan(nextSkills, targetRole, rec.role_overview || '');
                await loadJobOpportunities(targetRole, 'jobOpportunitiesGrid');
                showAlert('skillsAlert', `Roadmap, study plan, and job matches updated for "${targetRole}".`, 'success');
            } catch (err) {
                showAlert('skillsAlert', err.message || 'Failed to build roadmap.');
            } finally {
                setButtonLoading(btn, false);
            }
        });
    }

    // Initialize improve-resume.html (Upload Resume -> Match % + Visual Roadmap + Study Plan + Jobs)
    async function initImproveResumePage() {
        const form = document.getElementById('improveResumeForm');
        if (!form) return;

        const user = await requirePageAuth();
        if (!user) return;
        activeUserId = Number(user.user_id || 0);

        const fileInput = document.getElementById('resumeFileInput');
        const dropzone = document.getElementById('resumeDropzone');
        const dropzoneGroup = dropzone ? dropzone.closest('.form-group') : null;
        const fileLabel = document.getElementById('selectedFileName');
        const submitBtn = document.getElementById('analyzeUploadBtn');

        let existingUpload = null;
        const existingBox = document.createElement('div');
        existingBox.id = 'existingUploadNotice';
        existingBox.className = 'repeater-item hidden';
        existingBox.style.marginBottom = '18px';
        if (dropzoneGroup && dropzoneGroup.parentNode) {
            dropzoneGroup.parentNode.insertBefore(existingBox, dropzoneGroup);
        }

        function renderExistingUploadState() {
            if (existingUpload) {
                existingBox.classList.remove('hidden');
                existingBox.innerHTML = `
                    <div class="repeater-header" style="margin-bottom: 6px;">
                        <div>
                            <span class="repeater-title">Saved Uploaded Resume (1 per account)</span>
                            <div style="font-size: 0.92rem; font-weight: 700; margin-top: 4px;">${escapeHtml(existingUpload.original_filename)}</div>
                            <div style="font-size: 0.8rem; color: var(--text-muted);">
                                Already saved in MySQL. Enter a target job role above to re-analyze this resume, or remove it to upload a different file.
                            </div>
                        </div>
                        <button type="button" id="removeExistingUploadBtn" class="btn btn-danger btn-sm">Remove Uploaded Resume</button>
                    </div>
                `;
                if (dropzoneGroup) dropzoneGroup.classList.add('hidden');
                if (submitBtn) submitBtn.textContent = 'Analyze Saved Resume & Build Roadmap';

                const rmBtn = document.getElementById('removeExistingUploadBtn');
                if (rmBtn) {
                    rmBtn.addEventListener('click', async () => {
                        setButtonLoading(rmBtn, true, 'Removing...');
                        try {
                            await apiRequest(`uploads/${Number(existingUpload.upload_id)}`, {
                                method: 'DELETE',
                                body: {},
                            });
                            existingUpload = null;
                            fileInput.value = '';
                            fileLabel.textContent = 'Supported formats: .pdf, .docx (up to 5 MB)';
                            renderExistingUploadState();
                            showAlert('improveAlert', 'Uploaded resume removed. You can now upload one new resume.', 'info');
                        } catch (err) {
                            showAlert('improveAlert', err.message || 'Failed to remove uploaded resume.');
                            setButtonLoading(rmBtn, false);
                        }
                    });
                }
            } else {
                existingBox.classList.add('hidden');
                existingBox.innerHTML = '';
                if (dropzoneGroup) dropzoneGroup.classList.remove('hidden');
                if (submitBtn) submitBtn.textContent = 'Analyze Resume & Build Roadmap';
            }
        }

        try {
            const upList = await apiRequest('uploads', { method: 'GET' });
            if (Array.isArray(upList.uploads) && upList.uploads.length > 0) {
                existingUpload = upList.uploads[0];
            }
        } catch (err) {
            // Non-blocking
        }
        renderExistingUploadState();

        function validateSelectedFile(file) {
            if (!file) return false;
            const name = file.name.toLowerCase();
            if (!name.endsWith('.pdf') && !name.endsWith('.docx')) {
                showAlert('improveAlert', 'Only .pdf and .docx resume files are allowed.');
                fileInput.value = '';
                fileLabel.textContent = 'No file selected';
                return false;
            }
            if (file.size > MAX_FILE_SIZE) {
                showAlert('improveAlert', 'File size must not exceed 5 MB.');
                fileInput.value = '';
                fileLabel.textContent = 'No file selected';
                return false;
            }
            fileLabel.textContent = `${file.name} (${(file.size / 1024).toFixed(1)} KB)`;
            return true;
        }

        dropzone.addEventListener('click', () => fileInput.click());
        dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.classList.add('drag-over');
        });
        dropzone.addEventListener('dragleave', () => dropzone.classList.remove('drag-over'));
        dropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropzone.classList.remove('drag-over');
            if (e.dataTransfer.files && e.dataTransfer.files.length) {
                fileInput.files = e.dataTransfer.files;
                validateSelectedFile(e.dataTransfer.files[0]);
            }
        });
        fileInput.addEventListener('change', () => {
            if (fileInput.files.length) validateSelectedFile(fileInput.files[0]);
        });

        form.addEventListener('submit', async (e) => {
            e.preventDefault();
            showAlert('improveAlert', '');

            const file = fileInput.files && fileInput.files[0];
            const targetRole = document.getElementById('improveTargetRole').value.trim();

            if (!existingUpload && !validateSelectedFile(file)) {
                if (!file) showAlert('improveAlert', 'Please choose a PDF or DOCX resume file to upload.');
                return;
            }
            if (!targetRole) {
                showAlert('improveAlert', 'Please enter your target job role.');
                return;
            }

            setButtonLoading(submitBtn, true, 'Analyzing Resume...');
            try {
                let activeUpload = existingUpload;
                if (!activeUpload) {
                    // Step 1: Upload and extract PDF/DOCX text (1 per account)
                    const formData = new FormData();
                    formData.append('resume', file);
                    const uploadRes = await apiRequest('uploads', { method: 'POST', body: formData });
                    activeUpload = uploadRes.upload;
                    existingUpload = activeUpload;
                    renderExistingUploadState();
                }

                const extractedText = activeUpload ? (activeUpload.extracted_text || activeUpload.extracted_preview || '') : '';
                const extractedBox = document.getElementById('extractedTextBox');
                const extractedPre = document.getElementById('extractedTextPreview');
                if (extractedBox && extractedPre && extractedText) {
                    extractedBox.classList.remove('hidden');
                    extractedPre.textContent = extractedText;
                }

                // Step 2: Analyze resume against target role
                const aiRes = await apiRequest('ai/claude', {
                    method: 'POST',
                    body: {
                        action: 'analyze_resume',
                        upload_id: activeUpload.upload_id,
                        target_role: targetRole,
                    },
                });
                const analysis = aiRes.analysis || {};
                const missing = Array.isArray(analysis.missing_skills) ? analysis.missing_skills : [];
                const recommended = Array.isArray(analysis.recommended_skills) ? analysis.recommended_skills : [];

                const gapSkills = [];
                for (let i = 0; i < missing.length; i++) gapSkills.push(missing[i].skill_name);
                for (let i = 0; i < recommended.length; i++) gapSkills.push(recommended[i].skill_name);

                // Step 3: Fetch courses & study plan for the visual branching roadmap
                const rmParams = new URLSearchParams();
                if (gapSkills.length) rmParams.set('skills', gapSkills.join(','));
                rmParams.set('role', targetRole);
                const rmRes = await apiRequest(`roadmap?${rmParams.toString()}`, { method: 'GET' });
                const roadmap = rmRes.roadmap || {};

                renderRoadmapTree('improveRoadmapSection', {
                    matchPercent: analysis.match_percent !== undefined ? analysis.match_percent : (roadmap.match_percent || 0),
                    summaryText: analysis.overall_assessment || '',
                    skillsFound: analysis.skills_found || roadmap.skills_found || [],
                    branches: roadmap.branches || [],
                });

                // Step 4: Render 4-Week Study Plan
                const planBox = document.getElementById('improveStudyPlanSection');
                if (planBox) {
                    planBox.classList.remove('hidden');
                    planBox.innerHTML = `
                        <div class="card-header">
                            <h2 class="card-title">Your 4-Week Study Plan</h2>
                            <div style="display: flex; gap: 10px; align-items: center;">
                                <span id="improvePlanBadge" class="badge badge-success">0% Done</span>
                                <a href="skills.html" class="btn btn-soft btn-sm">Open Learning Tracker &rarr;</a>
                            </div>
                        </div>
                        <div class="match-bar-track" style="margin-top: 0;">
                            <div id="improvePlanBar" class="match-bar-fill" style="width: 0%;"></div>
                        </div>
                        <div id="improvePlanList" class="grid" style="gap: 10px;"></div>
                    `;
                    await renderStudyPlan(roadmap.study_plan || [], 'improvePlanList', 'improvePlanBadge', 'improvePlanBar');
                }

                // Step 5: Render Matched Job Opportunities
                const jobsBox = document.getElementById('improveJobsBox');
                if (jobsBox) {
                    jobsBox.classList.remove('hidden');
                    jobsBox.innerHTML = `
                        <div class="card-header">
                            <h2 class="card-title">Job Opportunities for Your Skills</h2>
                            <span class="badge badge-success">Live Role Match</span>
                        </div>
                        <div id="improveJobsInner" class="grid grid-2"></div>
                    `;
                    await loadJobOpportunities(targetRole, 'improveJobsInner');
                }

                showAlert('improveAlert', 'Resume analyzed! Your learning roadmap, study plan, and job matches are ready below.', 'success');
            } catch (err) {
                showAlert('improveAlert', err.message || 'Resume analysis failed.');
            } finally {
                setButtonLoading(submitBtn, false);
            }
        });
    }

    document.addEventListener('DOMContentLoaded', () => {
        initSkillsPage();
        initImproveResumePage();
    });
})();
