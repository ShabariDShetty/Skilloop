'use strict';

const mysql = require('mysql2/promise');

/**
 * Build mysql2 connection pool configuration from DATABASE_URL or discrete DB_* env vars.
 * Supports local XAMPP MySQL and SSL-enabled Railway/Aiven MySQL instances.
 */
function buildPoolConfig() {
    const databaseUrl = (process.env.DATABASE_URL || '').trim();
    const useSsl = String(process.env.DB_SSL || '').toLowerCase() === 'true';

    const baseOptions = {
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        charset: 'utf8mb4',
        namedPlaceholders: false,
    };

    if (databaseUrl) {
        const parsed = new URL(databaseUrl);
        const sslParam = parsed.searchParams.get('ssl') || parsed.searchParams.get('ssl-mode');
        const sslEnabled = useSsl || (sslParam && sslParam.toLowerCase() !== 'false' && sslParam.toLowerCase() !== 'disabled');

        return {
            ...baseOptions,
            host: parsed.hostname,
            port: Number(parsed.port || 3306),
            user: decodeURIComponent(parsed.username),
            password: decodeURIComponent(parsed.password),
            database: parsed.pathname.replace(/^\//, ''),
            ...(sslEnabled ? { ssl: { rejectUnauthorized: false } } : {}),
        };
    }

    return {
        ...baseOptions,
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASS || '',
        database: process.env.DB_NAME || 'skill_loop_db',
        ...(useSsl ? { ssl: { rejectUnauthorized: false } } : {}),
    };
}

const pool = mysql.createPool(buildPoolConfig());

/**
 * Verify MySQL connectivity on startup without crashing on import.
 */
async function testDbConnection() {
    const connection = await pool.getConnection();
    try {
        await connection.ping();
    } finally {
        connection.release();
    }
}

module.exports = {
    pool,
    buildPoolConfig,
    testDbConnection,
};
