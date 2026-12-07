'use strict';

const session = require('express-session');

const ONE_DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Custom MySQL-backed Express session store using the existing mysql2/promise pool.
 * Persists authenticated login sessions directly in the `user_sessions` table
 * so active logins are visible in SQL and survive server restarts.
 */
class MySQLSessionStore extends session.Store {
    constructor(pool, options = {}) {
        super();
        this.pool = pool;
        this.tableName = options.tableName || 'user_sessions';
        this.defaultTtlMs = Number(options.ttlMs || ONE_DAY_MS);
    }

    _resolveExpiryMs(sessionData) {
        const cookieExpires = sessionData && sessionData.cookie && sessionData.cookie.expires;
        if (cookieExpires) {
            const parsed = new Date(cookieExpires).getTime();
            if (Number.isFinite(parsed) && parsed > Date.now()) {
                return parsed;
            }
        }
        const maxAge =
            sessionData && sessionData.cookie && Number(sessionData.cookie.originalMaxAge || sessionData.cookie.maxAge);
        if (Number.isFinite(maxAge) && maxAge > 0) {
            return Date.now() + maxAge;
        }
        return Date.now() + this.defaultTtlMs;
    }

    _resolveUserId(sessionData) {
        const rawId = sessionData && sessionData.user && Number(sessionData.user.user_id);
        return Number.isInteger(rawId) && rawId > 0 ? rawId : null;
    }

    get(sid, callback) {
        this.pool
            .execute(
                `SELECT expires, data FROM \`${this.tableName}\` WHERE session_id = ? LIMIT 1`,
                [sid]
            )
            .then(([rows]) => {
                if (!rows.length) {
                    return callback(null, null);
                }
                const row = rows[0];
                if (Number(row.expires || 0) <= Date.now()) {
                    return this.destroy(sid, (err) => callback(err, null));
                }
                try {
                    const parsed = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
                    return callback(null, parsed);
                } catch (parseErr) {
                    return callback(parseErr);
                }
            })
            .catch((err) => callback(err));
    }

    set(sid, sessionData, callback = () => {}) {
        const expires = this._resolveExpiryMs(sessionData);
        const userId = this._resolveUserId(sessionData);
        const serialized = JSON.stringify(sessionData);

        this.pool
            .execute(
                `INSERT INTO \`${this.tableName}\` (session_id, user_id, expires, data)
                 VALUES (?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE
                    user_id = VALUES(user_id),
                    expires = VALUES(expires),
                    data = VALUES(data)`,
                [sid, userId, expires, serialized]
            )
            .then(() => callback(null))
            .catch((err) => callback(err));
    }

    touch(sid, sessionData, callback = () => {}) {
        const expires = this._resolveExpiryMs(sessionData);
        const userId = this._resolveUserId(sessionData);
        this.pool
            .execute(
                `UPDATE \`${this.tableName}\`
                 SET expires = ?, user_id = COALESCE(?, user_id)
                 WHERE session_id = ?`,
                [expires, userId, sid]
            )
            .then(() => callback(null))
            .catch((err) => callback(err));
    }

    destroy(sid, callback = () => {}) {
        this.pool
            .execute(`DELETE FROM \`${this.tableName}\` WHERE session_id = ?`, [sid])
            .then(() => callback(null))
            .catch((err) => callback(err));
    }

    cleanupExpired() {
        return this.pool.execute(`DELETE FROM \`${this.tableName}\` WHERE expires <= ?`, [Date.now()]);
    }
}

module.exports = MySQLSessionStore;
