'use strict';

const { cleanText } = require('../utils/validators');

function isYouTubeConfigured() {
    const apiKey = String(process.env.YOUTUBE_API_KEY || '').trim();
    return Boolean(apiKey && apiKey !== 'your-youtube-data-api-v3-key-here');
}

/**
 * Search educational skill tutorial videos via YouTube Data API v3.
 * Keeps YOUTUBE_API_KEY strictly on the Node.js backend.
 */
async function searchYouTubeVideos(query, maxResults = 4) {
    const apiKey = String(process.env.YOUTUBE_API_KEY || '').trim();
    if (!isYouTubeConfigured()) {
        const err = new Error(
            'YouTube tutorial search is optional and not configured. Add YOUTUBE_API_KEY in backend/.env to enable video search.'
        );
        err.statusCode = 503;
        err.code = 'YOUTUBE_NOT_CONFIGURED';
        throw err;
    }

    const boundedQuery = cleanText(query, 120);
    if (!boundedQuery) {
        const err = new Error('Search query is required to fetch YouTube tutorials.');
        err.statusCode = 422;
        throw err;
    }

    const count = Math.min(Math.max(Number(maxResults) || 4, 1), 8);

    const url = new URL('https://www.googleapis.com/youtube/v3/search');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('q', boundedQuery);
    url.searchParams.set('type', 'video');
    url.searchParams.set('maxResults', String(count));
    url.searchParams.set('relevanceLanguage', 'en');
    url.searchParams.set('safeSearch', 'strict');
    url.searchParams.set('videoEmbeddable', 'true');
    url.searchParams.set('key', apiKey);

    const response = await fetch(url.toString(), {
        method: 'GET',
        signal: AbortSignal.timeout(15000),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
        const msg = (data && data.error && data.error.message) || `YouTube API error (HTTP ${response.status})`;
        const err = new Error(`YouTube Data API returned an error: ${cleanText(msg, 220)}`);
        err.statusCode = 502;
        throw err;
    }

    const items = Array.isArray(data.items) ? data.items : [];
    return items
        .filter((item) => item && item.id && item.id.videoId && item.snippet)
        .map((item) => {
            const videoId = item.id.videoId;
            const sn = item.snippet;
            const thumb = (sn.thumbnails && (sn.thumbnails.medium || sn.thumbnails.high || sn.thumbnails.default)) || {};
            return {
                videoId,
                title: cleanText(sn.title || 'Untitled Video', 160),
                channelTitle: cleanText(sn.channelTitle || 'YouTube Creator', 100),
                description: cleanText(sn.description || '', 260),
                thumbnailUrl: thumb.url || '',
                publishedAt: sn.publishedAt || '',
                url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
                embedUrl: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}`,
            };
        });
}

module.exports = {
    isYouTubeConfigured,
    searchYouTubeVideos,
};
