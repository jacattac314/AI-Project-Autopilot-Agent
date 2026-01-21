import winston from 'winston';
import path from 'path';

const logFormat = winston.format.combine(
    winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    winston.format.errors({ stack: true }),
    winston.format.printf(({ level, message, timestamp, stack }) => {
        if (stack) {
            return `${timestamp} [${level.toUpperCase()}]: ${message}\n${stack}`;
        }
        return `${timestamp} [${level.toUpperCase()}]: ${message}`;
    })
);

const consoleFormat = winston.format.combine(
    winston.format.colorize(),
    winston.format.timestamp({ format: 'HH:mm:ss' }),
    winston.format.printf(({ level, message, timestamp }) => {
        return `${timestamp} ${level}: ${message}`;
    })
);

export const logger = winston.createLogger({
    level: process.env.LOG_LEVEL || 'info',
    format: logFormat,
    transports: [
        // Console output
        new winston.transports.Console({
            format: consoleFormat,
        }),
        // File output for errors
        new winston.transports.File({
            filename: 'autopilot-error.log',
            level: 'error',
        }),
        // File output for all logs
        new winston.transports.File({
            filename: 'autopilot.log',
        }),
    ],
});

// Helper functions for structured logging
export function logWorkItem(action: string, item: { id: string; title: string; source: string }) {
    logger.info(`[${item.source}] ${action}: "${item.title}" (${item.id})`);
}

export function logRisk(level: 'low' | 'medium' | 'high' | 'critical', message: string) {
    const emoji = {
        low: '🟢',
        medium: '🟡',
        high: '🟠',
        critical: '🔴',
    };
    logger.warn(`${emoji[level]} RISK [${level.toUpperCase()}]: ${message}`);
}

export function logArtifact(type: string, filename: string) {
    logger.info(`📄 Generated ${type}: ${filename}`);
}
