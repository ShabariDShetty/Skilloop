'use strict';

const { cleanText } = require('../utils/validators');

/**
 * Built-in Role & Skill Knowledge Base (used when ANTHROPIC_API_KEY is not configured).
 * Runs 100% locally with zero paid API keys while comparing against real MySQL user data.
 */
const ROLE_PROFILES = [
    {
        keywords: ['full stack', 'fullstack', 'mern', 'web developer', 'web dev'],
        title: 'Full Stack Developer',
        overview:
            'Full Stack Developers design responsive user interfaces, build secure REST APIs, model relational/non-relational databases, and deploy complete web applications.',
        skills: [
            { name: 'HTML5 & CSS3', category: 'Frontend', priority: 'High', reason: 'Foundation for semantic, accessible, and responsive web layouts.', tip: 'Build responsive layouts with CSS Grid and Flexbox without relying on heavy frameworks.' },
            { name: 'JavaScript (ES6+)', category: 'Frontend', priority: 'High', reason: 'Core language for interactive UIs, async fetch calls, and client-side validation.', tip: 'Master Promises, async/await, DOM events, and modular JS.' },
            { name: 'Node.js & Express.js', category: 'Backend', priority: 'High', reason: 'Industry-standard runtime and framework for building scalable REST APIs and middleware.', tip: 'Practice structuring routes, controllers, error handlers, and session/auth middleware.' },
            { name: 'MySQL & SQL Optimization', category: 'Database', priority: 'High', reason: 'Essential for relational schema design, foreign keys, joins, and parameterized queries.', tip: 'Practice multi-table JOINs, indexing, and ACID transactions.' },
            { name: 'REST API Security & Auth', category: 'Backend', priority: 'High', reason: 'Protects applications against SQL injection, XSS, CSRF, and broken access control.', tip: 'Implement bcrypt password hashing, CSRF tokens, and ownership checks.' },
            { name: 'Git & GitHub', category: 'Tools', priority: 'Medium', reason: 'Standard version control workflow for collaborating in engineering teams.', tip: 'Use feature branches, meaningful commits, and pull requests.' },
            { name: 'Docker Basics', category: 'Cloud', priority: 'Medium', reason: 'Packages backend and database services consistently across development and deployment.', tip: 'Write a Dockerfile and docker-compose.yml for your app + MySQL.' },
            { name: 'Automated API Testing', category: 'Tools', priority: 'Medium', reason: 'Verifies endpoints and prevents regressions before deployment.', tip: 'Write integration tests covering auth, CRUD, and error cases.' },
        ],
        softSkills: [
            { name: 'Problem Decomposition', reason: 'Breaks complex product requirements into clean frontend, API, and database tasks.' },
            { name: 'Technical Documentation', reason: 'Clear READMEs and API specs make projects easy for teams and recruiters to evaluate.' },
        ],
    },
    {
        keywords: ['frontend', 'front-end', 'ui developer', 'react', 'angular', 'vue'],
        title: 'Frontend Developer',
        overview:
            'Frontend Developers craft fast, accessible, responsive user interfaces and integrate cleanly with backend REST APIs.',
        skills: [
            { name: 'HTML5 Semantic Markup', category: 'Frontend', priority: 'High', reason: 'Improves accessibility (ARIA/screen readers) and SEO structure.', tip: 'Use semantic landmarks like header, nav, main, section, and form labels.' },
            { name: 'Modern CSS3 (Flexbox & Grid)', category: 'Frontend', priority: 'High', reason: 'Enables responsive multi-device layouts without layout breakage.', tip: 'Build mobile-first breakpoints and reusable CSS custom properties.' },
            { name: 'JavaScript (ES6+) & Fetch API', category: 'Frontend', priority: 'High', reason: 'Drives dynamic DOM updates, state handling, and backend communication.', tip: 'Practice handling loading states, errors, and clean async flows.' },
            { name: 'React or TypeScript', category: 'Frontend', priority: 'High', reason: 'Widely requested in modern frontend job postings for maintainable component architectures.', tip: 'Convert a vanilla JS module into typed components with clear props.' },
            { name: 'Web Accessibility & Performance', category: 'Frontend', priority: 'Medium', reason: 'Ensures fast page loads and keyboard-navigable interfaces for all users.', tip: 'Run browser Lighthouse audits and fix contrast/focus issues.' },
            { name: 'Git & GitHub', category: 'Tools', priority: 'Medium', reason: 'Essential for code reviews and team collaboration.', tip: 'Host live frontend previews on Vercel or Netlify via GitHub.' },
        ],
        softSkills: [
            { name: 'Visual Attention to Detail', reason: 'Catches spacing, alignment, and responsive edge cases early.' },
            { name: 'Cross-functional Collaboration', reason: 'Helps align UI designs closely with backend API contracts.' },
        ],
    },
    {
        keywords: ['backend', 'back-end', 'api developer', 'node', 'php', 'java', 'spring', 'django'],
        title: 'Backend Developer',
        overview:
            'Backend Developers architect reliable server-side APIs, enforce authentication and authorization, optimize database queries, and manage deployments.',
        skills: [
            { name: 'Node.js & Express.js', category: 'Backend', priority: 'High', reason: 'Core server framework for routing, middleware, and RESTful API design.', tip: 'Separate routes, controllers, services, and error middleware cleanly.' },
            { name: 'MySQL & Relational Design', category: 'Database', priority: 'High', reason: 'Ensures normalized schemas, data integrity, and fast indexed lookups.', tip: 'Practice EXPLAIN query plans and transaction rollbacks.' },
            { name: 'Authentication & Security (bcrypt, Sessions, CSRF)', category: 'Backend', priority: 'High', reason: 'Protects user credentials and prevents unauthorized cross-user access.', tip: 'Always use parameterized SQL queries and ownership checks.' },
            { name: 'API Testing & Postman', category: 'Tools', priority: 'Medium', reason: 'Validates status codes, error handling, and edge-case payloads.', tip: 'Create an automated test script covering every CRUD endpoint.' },
            { name: 'Docker & Cloud Deployment', category: 'Cloud', priority: 'Medium', reason: 'Standardizes environment configuration across staging and production.', tip: 'Deploy with environment variables and health-check endpoints.' },
            { name: 'Caching & Rate Limiting', category: 'Backend', priority: 'Medium', reason: 'Protects APIs from abuse and improves response latency under load.', tip: 'Use express-rate-limit and learn Redis caching fundamentals.' },
        ],
        softSkills: [
            { name: 'Systems Thinking', reason: 'Anticipates failure modes, database bottlenecks, and security edge cases.' },
            { name: 'Clear API Communication', reason: 'Produces consistent JSON responses and clear error messages for frontend teams.' },
        ],
    },
    {
        keywords: ['data analyst', 'data science', 'data scientist', 'machine learning', 'ml', 'ai'],
        title: 'Data Analyst / Data Scientist',
        overview:
            'Data roles combine SQL querying, Python data manipulation, statistical reasoning, and clear visual storytelling to turn raw datasets into actionable decisions.',
        skills: [
            { name: 'SQL & Data Aggregation', category: 'Database', priority: 'High', reason: 'Primary tool for extracting, joining, and summarizing structured data.', tip: 'Practice GROUP BY, window functions, and CTEs.' },
            { name: 'Python (Pandas & NumPy)', category: 'Technical', priority: 'High', reason: 'Standard ecosystem for data cleaning, transformation, and exploratory analysis.', tip: 'Clean a messy CSV dataset and compute summary metrics in a notebook.' },
            { name: 'Data Visualization (Tableau / Power BI / Matplotlib)', category: 'Tools', priority: 'High', reason: 'Communicates trends and KPIs clearly to non-technical stakeholders.', tip: 'Build an interactive dashboard answering 3 clear business questions.' },
            { name: 'Statistics & Hypothesis Testing', category: 'Technical', priority: 'Medium', reason: 'Prevents misleading conclusions from noisy or biased samples.', tip: 'Review confidence intervals, correlation vs causation, and A/B testing.' },
            { name: 'Scikit-learn Fundamentals', category: 'Technical', priority: 'Medium', reason: 'Core library for regression, classification, and model evaluation.', tip: 'Train a baseline model with train/test split and cross-validation.' },
        ],
        softSkills: [
            { name: 'Analytical Storytelling', reason: 'Translates charts and metrics into concise business recommendations.' },
            { name: 'Curiosity & Data Skepticism', reason: 'Catches missing values, outliers, and flawed assumptions before reporting.' },
        ],
    },
    {
        keywords: ['cloud', 'devops', 'sre', 'aws', 'azure', 'kubernetes'],
        title: 'Cloud / DevOps Engineer',
        overview:
            'Cloud & DevOps Engineers automate builds, containerize services, manage cloud infrastructure, and keep production systems secure and observable.',
        skills: [
            { name: 'Linux & Shell Scripting', category: 'Technical', priority: 'High', reason: 'Most cloud servers and CI runners operate in Linux environments.', tip: 'Practice process inspection, permissions, networking, and bash scripts.' },
            { name: 'Docker & Containers', category: 'Cloud', priority: 'High', reason: 'Standardizes application packaging across environments.', tip: 'Build multi-stage Dockerfiles to minimize image size.' },
            { name: 'CI/CD Pipelines (GitHub Actions)', category: 'Tools', priority: 'High', reason: 'Automates testing and deployments on every pull request.', tip: 'Add an automated test workflow to your GitHub repository.' },
            { name: 'Cloud Platforms (AWS / GCP / Railway)', category: 'Cloud', priority: 'High', reason: 'Required to provision compute, managed databases, and secret storage.', tip: 'Practice configuring IAM least-privilege roles and private VPC networking.' },
            { name: 'Networking & TLS/DNS Basics', category: 'Technical', priority: 'Medium', reason: 'Essential for debugging CORS, firewalls, reverse proxies, and HTTPS.', tip: 'Learn how ports, DNS records, and load balancers route traffic.' },
        ],
        softSkills: [
            { name: 'Incident Calmness & Root-Cause Analysis', reason: 'Helps diagnose production outages methodically using logs and metrics.' },
            { name: 'Security-First Mindset', reason: 'Keeps secrets, databases, and ports locked down by default.' },
        ],
    },
    {
        keywords: ['ui/ux', 'ui ux', 'ux designer', 'product designer', 'figma'],
        title: 'UI/UX Designer',
        overview:
            'UI/UX Designers research user workflows, design clear wireframes and prototypes, and build accessible design systems.',
        skills: [
            { name: 'Figma & Component Systems', category: 'Tools', priority: 'High', reason: 'Industry-standard tool for wireframing, auto-layout, and design handoff.', tip: 'Create reusable button, card, and form styles in Figma.' },
            { name: 'User Research & Wireframing', category: 'Technical', priority: 'High', reason: 'Validates user needs before investing engineering time.', tip: 'Map user flows and test low-fidelity prototypes with 3-5 users.' },
            { name: 'Accessibility (WCAG Contrast & Typography)', category: 'Frontend', priority: 'High', reason: 'Ensures interfaces are readable and usable for everyone.', tip: 'Verify color contrast ratios and clear focus states.' },
            { name: 'HTML5 & CSS3 Basics', category: 'Frontend', priority: 'Medium', reason: 'Helps design layouts that translate smoothly into responsive code.', tip: 'Learn Flexbox and CSS Grid constraints.' },
        ],
        softSkills: [
            { name: 'Empathy & User Advocacy', reason: 'Keeps design decisions grounded in real user pain points.' },
            { name: 'Design Critique Communication', reason: 'Explains design trade-offs clearly to stakeholders and developers.' },
        ],
    },
];

function matchRoleProfile(targetRole) {
    const lower = String(targetRole || '').toLowerCase();
    for (const profile of ROLE_PROFILES) {
        if (profile.keywords.some((kw) => lower.includes(kw))) {
            return profile;
        }
    }
    return ROLE_PROFILES[0]; // Default to well-rounded Full Stack / Software Developer matrix
}

function normalizeToken(s) {
    return String(s || '')
        .toLowerCase()
        .replace(/[^a-z0-9+#.]+/g, ' ')
        .trim();
}

function skillMatches(existingList, candidateSkillName) {
    const candTokens = normalizeToken(candidateSkillName)
        .split(' ')
        .filter((t) => t.length >= 2);

    return existingList.some((existing) => {
        const exNorm = normalizeToken(existing.skill_name || existing);
        if (!exNorm) return false;
        if (exNorm === normalizeToken(candidateSkillName)) return true;
        return candTokens.some((tok) => exNorm.includes(tok) || tok.includes(exNorm));
    });
}

function generateLocalSkillRecommendations(targetRole, existingSkills) {
    const roleProfile = matchRoleProfile(targetRole);
    const matching = [];
    const missing = [];
    const recommended = [];

    for (const sk of roleProfile.skills) {
        if (skillMatches(existingSkills, sk.name)) {
            matching.push(sk.name);
        } else {
            const entry = {
                skill_name: sk.name,
                category: sk.category,
                priority: sk.priority,
                reason: sk.reason,
                learning_tip: sk.tip,
            };
            if (sk.priority === 'High') {
                missing.push(entry);
            } else {
                recommended.push(entry);
            }
        }
    }

    // Also include existing skills that didn't map directly as recognized strengths if matching is small
    for (const ex of existingSkills) {
        if (ex.skill_name && !matching.some((m) => normalizeToken(m) === normalizeToken(ex.skill_name))) {
            // keep matching focused on role-aligned skills, or list if user has skills
        }
    }

    return {
        role_overview: `${roleProfile.overview} (Generated locally by Skill Loop's built-in role analyzer based on your ${existingSkills.length} saved skills for "${targetRole}".)`,
        matching_skills: matching,
        missing_skills: missing,
        recommended_skills: recommended.length ? recommended : roleProfile.skills.slice(0, 3).map((s) => ({
            skill_name: s.name,
            category: s.category,
            proficiency_target: 'Advanced',
            reason: s.reason,
            learning_tip: s.tip,
        })),
        soft_skills: roleProfile.softSkills,
    };
}

function generateLocalResumeAnalysis(resumeText, targetRole) {
    const text = String(resumeText || '');
    const lower = text.toLowerCase();
    const words = text.trim().split(/\s+/).filter(Boolean);
    const roleProfile = matchRoleProfile(targetRole);

    const hasEmail = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i.test(text);
    const hasPhone = /(?:\+?\d[\d\s\-()]{7,}\d)/.test(text);
    const hasLinks = /(linkedin\.com|github\.com|https?:\/\/)/i.test(text);
    const hasSummary = /\b(summary|objective|profile|about)\b/i.test(text);
    const hasEducation = /\b(education|b\.tech|b\.e|b\.sc|m\.tech|university|college|cgpa|gpa|degree)\b/i.test(text);
    const hasProjects = /\b(projects?|built|developed|implemented|created)\b/i.test(text);
    const hasExperience = /\b(experience|internship|intern|worked|company)\b/i.test(text);
    const hasMetrics = /\b\d+(%|\+|x|ms|s|users|records|tables)\b/i.test(text);

    const strengths = [];
    const improvements = [];
    const formatting = [];

    if (hasEmail && hasPhone) strengths.push('Contact details (email and phone) are clearly included.');
    else improvements.push('Ensure both a professional email address and phone number appear at the top of your resume.');

    if (hasLinks) strengths.push('Includes LinkedIn or GitHub/Portfolio links for recruiter verification.');
    else improvements.push('Add clickable LinkedIn and GitHub/Portfolio links so reviewers can inspect your code.');

    if (hasEducation) strengths.push('Education section is present with academic credentials.');
    else improvements.push('Add an Education section listing your degree, institution, graduation year, and CGPA/percentage.');

    if (hasProjects) strengths.push('Showcases practical projects demonstrating hands-on implementation.');
    else improvements.push('Add 2-3 technical projects detailing the problem solved and technologies used.');

    if (hasExperience) strengths.push('Includes work or internship experience.');
    if (hasMetrics) strengths.push('Contains concrete numbers or scale details.');
    else improvements.push('Where accurate, add concrete scope details (e.g., number of database tables, API endpoints, or team size) without exaggerating.');

    if (words.length < 150) {
        formatting.push(`Resume is relatively brief (${words.length} words). Expand project bullet points with architecture and tech stack details.`);
    } else if (words.length > 850) {
        formatting.push(`Resume is lengthy (${words.length} words). Tighten bullet points so it fits cleanly on 1 page for early-career roles.`);
    } else {
        strengths.push(`Balanced document length (${words.length} words), easy for recruiters to scan.`);
    }

    formatting.push('Use consistent bullet points starting with strong action verbs (Built, Designed, Implemented, Optimized).');
    formatting.push('Keep section headings standard (Summary, Skills, Projects, Experience, Education) for ATS compatibility.');

    const STOP_TOKENS = new Set(['data', 'and', 'for', 'the', 'with', 'basics', 'tools', 'web', 'core', 'api']);
    const skillsFound = [];
    const missingSkills = [];
    const recommendedSkills = [];
    for (const sk of roleProfile.skills) {
        const tokens = normalizeToken(sk.name)
            .split(' ')
            .filter((t) => t.length >= 2 && !STOP_TOKENS.has(t));
        const foundInText = tokens.some((tok) => {
            const escaped = tok.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
            return new RegExp(`\\b${escaped}\\b`, 'i').test(text);
        });
        if (foundInText) {
            skillsFound.push(sk.name);
        } else if (sk.priority === 'High') {
            missingSkills.push({
                skill_name: sk.name,
                category: sk.category,
                reason: `Not detected in your uploaded resume text; commonly expected for ${targetRole}. ${sk.reason}`,
            });
        } else {
            recommendedSkills.push({
                skill_name: sk.name,
                category: sk.category,
                priority: sk.priority,
                reason: sk.reason,
            });
        }
    }

    // Also scan common standalone skills using whole-word boundaries so "Java" does not match "JavaScript"
    const commonSkills = ['Excel', 'SQL', 'Python', 'Java', 'PHP', 'React', 'Node.js', 'Express', 'MySQL', 'HTML5', 'CSS3', 'JavaScript', 'Git', 'Docker', 'Figma'];
    for (const cs of commonSkills) {
        const escaped = cs.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`\\b${escaped}\\b`, 'i').test(text) && !skillsFound.some((s) => s.toLowerCase().includes(cs.toLowerCase()))) {
            skillsFound.push(cs);
        }
    }

    const totalExpected = Math.max(1, roleProfile.skills.length);
    const matchedRoleCount = roleProfile.skills.length - (missingSkills.length + recommendedSkills.length);
    const matchPercent = Math.round((matchedRoleCount / totalExpected) * 100);

    const summarySuggestions = hasSummary
        ? `Your resume includes a summary/objective section. Tailor its opening line directly to "${targetRole}" and highlight your strongest 3-4 technical skills and key project outcome.`
        : `No dedicated Professional Summary heading was detected. Add a concise 2-3 sentence Professional Summary at the top targeting "${targetRole}".`;

    const projectSuggestions = hasProjects
        ? [
              {
                  project: 'Project Descriptions',
                  suggestion: `Lead each project bullet with an action verb, specify the stack you used (e.g., frontend, backend, database), and state what problem the application solves for "${targetRole}" reviewers.`,
              },
          ]
        : [
              {
                  project: 'Missing Projects Section',
                  suggestion: 'Include at least two academic or personal projects with title, tech stack, and 2 concise bullet points describing your implementation.',
              },
          ];

    return {
        match_percent: matchPercent,
        skills_found: skillsFound,
        overall_assessment: `Your resume matches ${matchPercent}% of core skills expected for "${targetRole}". ${skillsFound.length ? `Found ${skillsFound.join(', ')}. ` : ''}${missingSkills.length ? `Focus next on ${missingSkills.map((m) => m.skill_name).slice(0, 3).join(', ')} to become job-ready.` : 'Strong technical alignment for this role.'}`,
        strengths,
        improvement_suggestions: improvements,
        summary_suggestions: summarySuggestions,
        project_description_suggestions: projectSuggestions,
        formatting_recommendations: formatting,
        missing_skills: missingSkills,
        recommended_skills: recommendedSkills,
    };
}

function generateLocalSummary({ target_role, career_objective, education, skills, projects, experience }) {
    const role = cleanText(target_role, 150) || 'Software Developer';
    const topSkills = (Array.isArray(skills) ? skills : [])
        .map((s) => cleanText(s && s.skill_name ? s.skill_name : s, 60))
        .filter(Boolean)
        .slice(0, 6);

    const edu = Array.isArray(education) && education[0] ? education[0] : null;
    const eduPhrase = edu && edu.degree
        ? `${cleanText(edu.degree, 60)}${edu.field_of_study ? ` in ${cleanText(edu.field_of_study, 80)}` : ''} candidate`
        : 'Motivated technology candidate';

    const projCount = Array.isArray(projects) ? projects.filter((p) => p && p.project_title).length : 0;
    const exp = Array.isArray(experience) && experience[0] && experience[0].job_title ? experience[0] : null;

    const parts = [
        `${eduPhrase} targeting a ${role} position${topSkills.length ? ` with hands-on skills in ${topSkills.join(', ')}` : ''}.`,
    ];

    if (exp) {
        parts.push(
            `Brings practical experience as ${cleanText(exp.job_title, 80)}${exp.company_name ? ` at ${cleanText(exp.company_name, 80)}` : ''}.`
        );
    }
    if (projCount > 0) {
        parts.push(
            `Demonstrated ability to design, build, and deliver ${projCount} practical software project${projCount > 1 ? 's' : ''} with clean architecture and reliable data handling.`
        );
    } else {
        parts.push('Focused on writing clean, maintainable code and continuously strengthening real-world engineering skills.');
    }

    const objective = career_objective
        ? cleanText(career_objective, 1200)
        : `Seeking a ${role} opportunity to apply technical problem-solving skills, contribute to production software, and grow alongside an engineering team.`;

    return {
        professional_summary: parts.join(' '),
        career_objective: objective,
    };
}

function improveLocalProject({ project_title, description, technologies, target_role }) {
    const title = cleanText(project_title, 200);
    const desc = cleanText(description, 3000);
    const tech = cleanText(technologies, 500);

    const trimmed = desc.replace(/\s+/g, ' ').trim();
    const capitalized = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
    const endsWithPeriod = /[.!?]$/.test(capitalized);
    const baseSentence = endsWithPeriod ? capitalized : `${capitalized}.`;

    const improved = tech
        ? `Designed and built ${title} using ${tech}. ${baseSentence}`
        : `Designed and built ${title}. ${baseSentence}`;

    return {
        improved_description: cleanText(improved, 3500),
        notes: `Structured cleanly around your stated technologies${target_role ? ` for ${target_role}` : ''} without inventing metrics (generated locally without Claude API key).`,
    };
}

module.exports = {
    generateLocalSkillRecommendations,
    generateLocalResumeAnalysis,
    generateLocalSummary,
    improveLocalProject,
};
