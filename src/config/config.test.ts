import { describe, it, expect } from 'vitest';
import { loadConfig, validateConfig, isSourceConfigured, Config } from './index';

describe('loadConfig', () => {
    it('should return a valid config object with defaults', () => {
        const config = loadConfig();
        expect(config).toBeDefined();
        expect(config.notion).toBeDefined();
        expect(config.jira).toBeDefined();
        expect(config.github).toBeDefined();
        expect(config.ai).toBeDefined();
        expect(config.slack).toBeDefined();
        expect(config.monitoring).toBeDefined();
        expect(config.output).toBeDefined();
    });

    it('should have valid monitoring defaults', () => {
        const config = loadConfig();
        expect(config.monitoring.stalledThresholdDays).toBeGreaterThan(0);
        expect(config.monitoring.prReviewStaleDays).toBeGreaterThan(0);
    });
});

describe('validateConfig', () => {
    it('should not throw for empty credentials (not configured)', () => {
        const config = loadConfig();
        expect(() => validateConfig(config)).not.toThrow();
    });

    it('should throw for invalid Notion API key', () => {
        const config = loadConfig();
        const badConfig: Config = {
            ...config,
            notion: { apiKey: 'bad_key_format', databaseId: 'db-id' },
        };
        expect(() => validateConfig(badConfig)).toThrow(/Notion API key/);
    });

    it('should throw for invalid Jira host', () => {
        const config = loadConfig();
        const badConfig: Config = {
            ...config,
            jira: { ...config.jira, host: 'not-atlassian.com' },
        };
        expect(() => validateConfig(badConfig)).toThrow(/Jira host/);
    });

    it('should throw for short GitHub token', () => {
        const config = loadConfig();
        const badConfig: Config = {
            ...config,
            github: { ...config.github, token: 'short' },
        };
        expect(() => validateConfig(badConfig)).toThrow(/GitHub token/);
    });
});

describe('isSourceConfigured', () => {
    const baseConfig = loadConfig();

    it('should return false when no credentials are set', () => {
        expect(isSourceConfigured(baseConfig, 'notion')).toBe(false);
        expect(isSourceConfigured(baseConfig, 'jira')).toBe(false);
        expect(isSourceConfigured(baseConfig, 'github')).toBe(false);
    });

    it('should return true when all Notion fields are set', () => {
        const config: Config = {
            ...baseConfig,
            notion: { apiKey: 'secret_test', databaseId: 'db-123' },
        };
        expect(isSourceConfigured(config, 'notion')).toBe(true);
    });

    it('should return false when Notion is partially configured', () => {
        const config: Config = {
            ...baseConfig,
            notion: { apiKey: 'secret_test', databaseId: '' },
        };
        expect(isSourceConfigured(config, 'notion')).toBe(false);
    });

    it('should return true when all GitHub fields are set', () => {
        const config: Config = {
            ...baseConfig,
            github: { token: 'ghp_xxxxxxxxxxxxxxxxxxxx', owner: 'org', repo: 'repo' },
        };
        expect(isSourceConfigured(config, 'github')).toBe(true);
    });

    it('should return true when all Jira fields are set', () => {
        const config: Config = {
            ...baseConfig,
            jira: { host: 'test.atlassian.net', email: 'a@b.com', apiToken: 'tok', projectKey: 'PROJ' },
        };
        expect(isSourceConfigured(config, 'jira')).toBe(true);
    });
});
