<?php
/**
 * Skill Loop - Private Environment Configuration Example
 *
 * Copy this file to `backend/config/env.php` (which is gitignored) and fill in
 * your real credentials before running the application.
 * On cloud hosts, you may set real environment variables instead.
 */

return [
    // MySQL Database Configuration (XAMPP defaults shown)
    'DB_HOST' => '127.0.0.1',
    'DB_PORT' => '3306',
    'DB_NAME' => 'skill_loop_db',
    'DB_USER' => 'root',
    'DB_PASS' => '',

    // Anthropic Claude API Configuration (Keep strictly secret!)
    'ANTHROPIC_API_KEY' => 'your-anthropic-api-key-here',
    'CLAUDE_MODEL' => 'claude-sonnet-4-20250514',

    // Optional CORS origin when frontend & backend are on separate domains
    // Example: 'https://your-skill-loop-frontend.netlify.app'
    'ALLOWED_ORIGIN' => '',
];
