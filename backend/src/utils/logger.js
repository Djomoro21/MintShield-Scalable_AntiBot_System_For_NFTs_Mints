import fs from 'fs';
import path from 'path';

const LOG_LEVELS = {
    debug: 0,
    info: 1,
    warn: 2,
    error: 3
};

const CURRENT_LEVEL = process.env.LOG_LEVEL || (process.env.NODE_ENV === 'production' ? 'info' : 'debug');

class Logger {
    constructor() {
        this.level = LOG_LEVELS[CURRENT_LEVEL] || 1;
    }

    _format(level, message, meta = {}) {
        const timestamp = new Date().toISOString();
        const metaStr = Object.keys(meta).length ? ` | ${JSON.stringify(meta)}` : '';
        return `[${timestamp}] ${level.toUpperCase()}: ${message}${metaStr}`;
    }

    _log(level, message, meta) {
        if (LOG_LEVELS[level] >= this.level) {
            const formatted = this._format(level, message, meta);

            // Console output
            if (level === 'error') {
                console.error(formatted);
            } else if (level === 'warn') {
                console.warn(formatted);
            } else {
                console.log(formatted);
            }
        }
    }

    debug(message, meta) { this._log('debug', message, meta); }
    info(message, meta) { this._log('info', message, meta); }
    warn(message, meta) { this._log('warn', message, meta); }
    error(message, meta) { this._log('error', message, meta); }
}

export const logger = new Logger();
