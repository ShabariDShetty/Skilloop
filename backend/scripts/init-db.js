'use strict';

const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
const mysql = require('mysql2/promise');
const { buildPoolConfig } = require('../config/db');

async function initDatabase() {
    const sqlPath = path.join(__dirname, '..', '..', 'database', 'database.sql');
    let sql = fs.readFileSync(sqlPath, 'utf8');

    const cfg = buildPoolConfig();
    const targetDb = cfg.database || 'skill_loop_db';
    const isUsingDatabaseUrl = Boolean((process.env.DATABASE_URL || '').trim());

    let connConfig;
    if (isUsingDatabaseUrl) {
        // Managed MySQL hosts (Aiven/Railway) often provide a pre-created database (e.g. defaultdb or railway)
        sql = sql
            .replace(/CREATE DATABASE IF NOT EXISTS skill_loop_db[\s\S]*?;/i, '')
            .replace(/USE skill_loop_db\s*;/i, '');
        connConfig = {
            ...cfg,
            multipleStatements: true,
        };
    } else {
        // Local MySQL / XAMPP: connect without selecting DB first so CREATE DATABASE runs cleanly
        const { database, ...withoutDb } = cfg;
        connConfig = {
            ...withoutDb,
            multipleStatements: true,
        };
    }

    const conn = await mysql.createConnection(connConfig);

    try {
        await conn.query(sql);
        const [tables] = await conn.query(`SHOW TABLES FROM \`${targetDb.replace(/`/g, '')}\``);
        console.log(
            `Database "${targetDb}" initialized successfully. Tables:`,
            tables.map((row) => Object.values(row)[0])
        );
    } finally {
        await conn.end();
    }
}

initDatabase().catch((err) => {
    console.error('Failed to initialize database:', err.code || err.message);
    process.exit(1);
});
