'use strict';

const { cleanText } = require('../utils/validators');

function getAnthropicConfig() {
    const apiKey = String(process.env.ANTHROPIC_API_KEY || '').trim();
    const model = String(process.env.CLAUDE_MODEL || 'claude-sonnet-4-20250514').trim() || 'claude-sonnet-4-20250514';
    return { apiKey, model };
}

function isClaudeConfigured() {
    const { apiKey } = getAnthropicConfig();
    return Boolean(apiKey && apiKey !== 'your-anthropic-api-key-here');
}

async function callClaudeApi(systemPrompt, userPrompt, maxTokens = 1600) {
    const { apiKey, model } = getAnthropicConfig();

    if (!isClaudeConfigured()) {
        const err = new Error(
            'Claude AI is optional and currently not configured. Add ANTHROPIC_API_KEY in backend/.env to enable AI features.'
        );
        err.statusCode = 503;
        err.code = 'AI_NOT_CONFIGURED';
        throw err;
    }

    const response = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        signal: AbortSignal.timeout(45000),
        headers: {
            'Content-Type': 'application/json',
            'x-api-key': apiKey,
            'anthropic-version': '2023-06-01',
        },
        body: JSON.stringify({
            model,
            max_tokens: maxTokens,
            temperature: 0.3,
            system: systemPrompt,
            messages: [
                {
                    role: 'user',
                    content: userPrompt,
                },
            ],
        }),
    });

    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
        const apiMsg = (data && data.error && data.error.message) || `Claude API error (HTTP ${response.status})`;
        const err = new Error(`Claude API returned an error: ${cleanText(apiMsg, 220)}`);
        err.statusCode = 502;
        throw err;
    }

    const text = (data.content || [])
        .filter((block) => block && block.type === 'text')
        .map((block) => String(block.text || ''))
        .join('');

    if (!text.trim()) {
        const err = new Error('Claude API returned an empty response.');
        err.statusCode = 502;
        throw err;
    }

    return text;
}

function decodeClaudeJson(rawText) {
    let trimmed = String(rawText || '').trim();
    const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/);
    if (fenceMatch) {
        trimmed = fenceMatch[1].trim();
    }

    try {
        return JSON.parse(trimmed);
    } catch {
        const objMatch = trimmed.match(/\{[\s\S]*\}/);
        if (objMatch) {
            try {
                return JSON.parse(objMatch[0]);
            } catch {
                // Fall through
            }
        }
    }

    const err = new Error('Could not parse structured JSON from AI response. Please try again.');
    err.statusCode = 502;
    throw err;
}

module.exports = {
    isClaudeConfigured,
    callClaudeApi,
    decodeClaudeJson,
};
