'use strict';

const { getCourseOptionsForSkill } = require('./courseService');
const { cleanText } = require('../utils/validators');

const JOB_CATALOG = [
    {
        id: 'jr-fullstack',
        title: 'Junior Full Stack Web Developer',
        level: 'Entry-Level / Fresher',
        workType: 'Full-Time / Hybrid / Remote',
        summary: 'Build end-to-end web apps combining responsive HTML/CSS/JS interfaces with REST APIs and MySQL databases.',
        requiredSkills: ['HTML5', 'CSS3', 'JavaScript', 'Node.js', 'Express', 'MySQL', 'Git', 'REST API'],
    },
    {
        id: 'backend-node',
        title: 'Backend Developer (Node.js & SQL)',
        level: 'Entry-Level / 0-2 yrs',
        workType: 'Full-Time / Remote',
        summary: 'Design RESTful endpoints, manage MySQL schemas and prepared queries, and secure user authentication.',
        requiredSkills: ['Node.js', 'Express', 'MySQL', 'SQL', 'REST API', 'Security', 'Docker', 'Git'],
    },
    {
        id: 'frontend-dev',
        title: 'Frontend Web Developer',
        level: 'Entry-Level / Fresher',
        workType: 'Full-Time / Hybrid',
        summary: 'Create fast, accessible, mobile-responsive web interfaces and connect them cleanly to backend APIs.',
        requiredSkills: ['HTML5', 'CSS3', 'JavaScript', 'React', 'TypeScript', 'Accessibility', 'Git'],
    },
    {
        id: 'php-web-dev',
        title: 'PHP & MySQL Web Developer',
        level: 'Entry-Level / Internship',
        workType: 'Full-Time / On-site / Hybrid',
        summary: 'Develop and maintain database-driven PHP/MySQL portals, dashboards, and form workflows.',
        requiredSkills: ['PHP', 'MySQL', 'HTML5', 'CSS3', 'JavaScript', 'SQL', 'Git'],
    },
    {
        id: 'data-analyst',
        title: 'Junior Data Analyst',
        level: 'Entry-Level / Fresher',
        workType: 'Full-Time / Hybrid',
        summary: 'Query structured databases with SQL, analyze trends in Python, and communicate insights via visual dashboards.',
        requiredSkills: ['SQL', 'MySQL', 'Python', 'Pandas', 'Visualization', 'Statistics', 'Excel'],
    },
    {
        id: 'cloud-devops',
        title: 'Cloud & DevOps Associate',
        level: 'Entry-Level / Associate',
        workType: 'Full-Time / Remote',
        summary: 'Containerize web services with Docker, automate CI/CD pipelines, and manage Linux/cloud deployments.',
        requiredSkills: ['Linux', 'Docker', 'CI/CD', 'Git', 'Cloud', 'Networking', 'Shell'],
    },
    {
        id: 'ui-ux-dev',
        title: 'UI/UX Designer & Prototyper',
        level: 'Internship / Junior',
        workType: 'Full-Time / Remote',
        summary: 'Design wireframes, Figma component libraries, and accessible user journeys for web products.',
        requiredSkills: ['Figma', 'User Research', 'Accessibility', 'HTML5', 'CSS3', 'Wireframing'],
    },
    {
        id: 'swe-intern',
        title: 'Software Engineering Intern',
        level: 'Internship',
        workType: 'Internship / Hybrid',
        summary: 'Collaborate with product engineers on full-stack features, bug fixes, SQL queries, and testing.',
        requiredSkills: ['JavaScript', 'Python', 'Git', 'SQL', 'HTML5', 'CSS3', 'Testing'],
    },
];

function normalize(str) {
    return String(str || '')
        .toLowerCase()
        .replace(/[^a-z0-9+#.]+/g, ' ')
        .trim();
}

function hasSkillMatch(userSkills, requiredSkill) {
    const reqTokens = normalize(requiredSkill)
        .split(' ')
        .filter((t) => t.length >= 2);

    return userSkills.some((u) => {
        const uNorm = normalize(u.skill_name || u);
        if (!uNorm) return false;
        if (uNorm === normalize(requiredSkill)) return true;
        return reqTokens.some((tok) => uNorm.includes(tok) || tok.includes(uNorm));
    });
}

function buildJobPortalLinks(jobTitle, matchedSkills) {
    const titleQ = encodeURIComponent(jobTitle);
    const skillStr = matchedSkills.slice(0, 2).join(' ');
    const combinedQ = encodeURIComponent(skillStr ? `${jobTitle} ${skillStr}` : jobTitle);

    return [
        {
            platform: 'LinkedIn Jobs',
            url: `https://www.linkedin.com/jobs/search/?keywords=${titleQ}`,
        },
        {
            platform: 'Indeed',
            url: `https://www.indeed.com/jobs?q=${combinedQ}`,
        },
        {
            platform: 'Naukri',
            url: `https://www.naukri.com/${jobTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-jobs`,
        },
        {
            platform: 'Internshala',
            url: `https://internshala.com/jobs/keywords-${encodeURIComponent(jobTitle.toLowerCase())}/`,
        },
    ];
}

function matchJobOpportunities(userSkills, targetRole = '') {
    const cleanRole = normalize(targetRole);

    const scored = JOB_CATALOG.map((job) => {
        const matched = [];
        const missing = [];

        for (const req of job.requiredSkills) {
            if (hasSkillMatch(userSkills, req)) {
                matched.push(req);
            } else {
                missing.push(req);
            }
        }

        const matchPercent = Math.round((matched.length / job.requiredSkills.length) * 100);
        const roleBoost = cleanRole && normalize(job.title).includes(cleanRole) ? 15 : 0;

        return {
            id: job.id,
            title: job.title,
            level: job.level,
            work_type: job.workType,
            summary: job.summary,
            match_percent: matchPercent,
            matched_skills: matched,
            skills_to_add: missing,
            apply_links: buildJobPortalLinks(job.title, matched),
            _sortScore: matchPercent + roleBoost,
        };
    });

    scored.sort((a, b) => b._sortScore - a._sortScore || b.matched_skills.length - a.matched_skills.length);

    return scored.slice(0, 6).map(({ _sortScore, ...rest }) => rest);
}

/**
 * Build a 4-stage visual learning roadmap ("map") with multi-platform course options per node.
 */
async function buildLearningRoadmap({ savedSkills = [], focusSkills = [], targetRole = '' }) {
    const cleanRole = cleanText(targetRole, 120) || 'Full Stack Developer';

    // Determine up to 4 priority skills to display on the visual learning tree
    const treeSkills = [];
    const seen = new Set();

    for (const s of focusSkills) {
        const clean = cleanText(s, 100);
        const key = normalize(clean);
        if (clean && !seen.has(key)) {
            seen.add(key);
            treeSkills.push(clean);
        }
    }

    if (treeSkills.length < 3) {
        const defaults = savedSkills.length
            ? [...savedSkills.map((s) => s.skill_name), 'Docker Basics', 'REST API Security', 'Automated Testing']
            : ['JavaScript (ES6+)', 'Node.js & Express.js', 'MySQL & SQL Optimization', 'Docker Basics'];
        for (const d of defaults) {
            if (treeSkills.length >= 4) break;
            const key = normalize(d);
            if (!seen.has(key)) {
                seen.add(key);
                treeSkills.push(d);
            }
        }
    }

    const branchSkills = treeSkills.slice(0, 4);
    const treeBranches = await Promise.all(
        branchSkills.map(async (skillName) => {
            const allCourses = await getCourseOptionsForSkill(skillName);
            // Pick 2-3 distinct platform cards per branch (e.g. Coursera, edX, Udemy, YouTube)
            const picked = allCourses.slice(0, 3);
            return {
                skill_name: skillName,
                courses: picked,
            };
        })
    );

    // Build a simple 4-week study plan based on branchSkills
    const studyPlan = [
        {
            week: 'Week 1',
            title: `Learn Fundamentals: ${branchSkills[0] || 'Core Concepts'}`,
            goal: 'Complete 1 beginner module or crash course and take short notes.',
        },
        {
            week: 'Week 2',
            title: `Practice & Exercises: ${branchSkills[1] || branchSkills[0] || 'Core Practice'}`,
            goal: 'Build 2 small hands-on exercises and save the skill in your Skill Loop profile.',
        },
        {
            week: 'Week 3',
            title: `Build a Mini-Project: ${branchSkills[2] || 'Full Stack Integration'}`,
            goal: 'Combine your learned skills into a real project and add it to your resume.',
        },
        {
            week: 'Week 4',
            title: `Polish & Apply for ${cleanRole}`,
            goal: 'Update your Skill Loop resume, export PDF, and apply to top matched jobs below.',
        },
    ];

    const matchedJobs = matchJobOpportunities(savedSkills, cleanRole);
    const topMatchPercent = matchedJobs.length ? matchedJobs[0].match_percent : 0;

    return {
        target_role: cleanRole,
        match_percent: topMatchPercent,
        skills_found: savedSkills.map((s) => s.skill_name),
        branches: treeBranches,
        study_plan: studyPlan,
    };
}

module.exports = {
    matchJobOpportunities,
    buildLearningRoadmap,
};
