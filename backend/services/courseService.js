'use strict';

const { isYouTubeConfigured, searchYouTubeVideos } = require('./youtubeService');
const { cleanText } = require('../utils/validators');

const OFFICIAL_RESOURCES = [
    {
        match: ['html', 'css', 'flexbox', 'grid', 'accessibility', 'wcag'],
        platform: 'MDN Web Docs',
        type: 'Free Documentation',
        title: 'MDN Learn Web Development (HTML, CSS & Accessibility)',
        url: 'https://developer.mozilla.org/en-US/docs/Learn',
    },
    {
        match: ['javascript', 'es6', 'fetch', 'dom'],
        platform: 'freeCodeCamp',
        type: 'Free Interactive',
        title: 'JavaScript Algorithms & Data Structures Curriculum',
        url: 'https://www.freecodecamp.org/learn/javascript-algorithms-and-data-structures-v8/',
    },
    {
        match: ['node', 'express', 'rest api', 'api security'],
        platform: 'Node.js Official',
        type: 'Free Guide',
        title: 'Node.js Official Learn & Express Guides',
        url: 'https://nodejs.org/en/learn/getting-started/introduction-to-nodejs',
    },
    {
        match: ['mysql', 'sql', 'database'],
        platform: 'MySQL Official',
        type: 'Free Documentation',
        title: 'MySQL 8.0 Official Tutorial & Reference',
        url: 'https://dev.mysql.com/doc/refman/8.0/en/tutorial.html',
    },
    {
        match: ['docker', 'container'],
        platform: 'Docker Docs',
        type: 'Free Hands-On',
        title: 'Docker Official Get Started Workshop',
        url: 'https://docs.docker.com/get-started/',
    },
    {
        match: ['git', 'github'],
        platform: 'Git Official',
        type: 'Free Book & Labs',
        title: 'Pro Git Official Book & GitHub Skills',
        url: 'https://skills.github.com/',
    },
    {
        match: ['react', 'typescript'],
        platform: 'React Official',
        type: 'Free Interactive',
        title: 'React Official Interactive Learn Guide',
        url: 'https://react.dev/learn',
    },
    {
        match: ['python', 'pandas', 'numpy', 'scikit'],
        platform: 'Python Official',
        type: 'Free Tutorial',
        title: 'Python Official Tutorial & Data Science Foundations',
        url: 'https://docs.python.org/3/tutorial/',
    },
    {
        match: ['figma', 'ui/ux', 'ux', 'wirefram'],
        platform: 'Figma Learn',
        type: 'Free Design Course',
        title: 'Figma Official Design Basics & Tutorials',
        url: 'https://help.figma.com/hc/en-us/categories/360002051613-Get-started',
    },
    {
        match: ['linux', 'shell', 'bash'],
        platform: 'Linux Foundation',
        type: 'Free Training',
        title: 'Linux Command Line & Shell Fundamentals',
        url: 'https://training.linuxfoundation.org/resources/',
    },
];

function findOfficialResource(skillName) {
    const lower = String(skillName || '').toLowerCase();
    return OFFICIAL_RESOURCES.find((r) => r.match.some((kw) => lower.includes(kw))) || null;
}

/**
 * Return multiple direct course & tutorial links across Coursera, Udemy, YouTube, edX, and official docs/freeCodeCamp.
 */
async function getCourseOptionsForSkill(skillName) {
    const cleanSkill = cleanText(skillName, 100);
    if (!cleanSkill) return [];

    const q = encodeURIComponent(cleanSkill);
    const ytFullCourseQ = encodeURIComponent(`${cleanSkill} full course`);
    const courses = [];

    // 1. YouTube (Live YouTube Data API v3 videos if key is configured, otherwise direct YouTube course links)
    if (isYouTubeConfigured()) {
        try {
            const videos = await searchYouTubeVideos(`${cleanSkill} full course tutorial`, 2);
            for (const v of videos) {
                courses.push({
                    platform: 'YouTube',
                    type: 'Free Video',
                    title: v.title,
                    provider: v.channelTitle,
                    thumbnailUrl: v.thumbnailUrl || '',
                    url: v.url,
                });
            }
        } catch {
            // Fall back to direct YouTube course link if API quota/network fails
        }
    }

    if (!courses.some((c) => c.platform === 'YouTube')) {
        courses.push({
            platform: 'YouTube',
            type: 'Free Video Course',
            title: `${cleanSkill} — Full Video Course & Crash Tutorials`,
            provider: 'YouTube Learning',
            thumbnailUrl: '',
            url: `https://www.youtube.com/results?search_query=${ytFullCourseQ}`,
        });
    }

    // 2. Coursera
    courses.push({
        platform: 'Coursera',
        type: 'Certificate / Free Audit',
        title: `${cleanSkill} Specializations & Guided Projects`,
        provider: 'Coursera',
        thumbnailUrl: '',
        url: `https://www.coursera.org/courses?query=${q}`,
    });

    // 3. Udemy
    courses.push({
        platform: 'Udemy',
        type: 'Top-Rated Courses',
        title: `Complete ${cleanSkill} Bootcamp & Practical Courses`,
        provider: 'Udemy',
        thumbnailUrl: '',
        url: `https://www.udemy.com/courses/search/?q=${q}&sort=highest-rated`,
    });

    // 4. Official Docs / freeCodeCamp
    const official = findOfficialResource(cleanSkill);
    if (official) {
        courses.push({
            platform: official.platform,
            type: official.type,
            title: official.title,
            provider: official.platform,
            thumbnailUrl: '',
            url: official.url,
        });
    } else {
        courses.push({
            platform: 'freeCodeCamp',
            type: 'Free Handbook & Guides',
            title: `${cleanSkill} Articles & Step-by-Step Guides`,
            provider: 'freeCodeCamp',
            thumbnailUrl: '',
            url: `https://www.freecodecamp.org/news/search/?query=${q}`,
        });
    }

    // 5. edX
    courses.push({
        platform: 'edX',
        type: 'University Course',
        title: `${cleanSkill} Professional & University Courses`,
        provider: 'edX',
        thumbnailUrl: '',
        url: `https://www.edx.org/search?q=${q}`,
    });

    return courses;
}

module.exports = {
    getCourseOptionsForSkill,
};
