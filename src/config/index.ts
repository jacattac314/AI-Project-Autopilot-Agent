import dotenv from 'dotenv';
import { z } from 'zod';
import { ConfigurationError } from '../models/errors';
import { MONITORING_DEFAULTS } from './constants';

dotenv.config();

export type AIProviderType = 'openai' | 'anthropic';

/** Zod schema for Notion configuration */
const notionConfigSchema = z.object({
    apiKey: z.string().default(''),
    databaseId: z.string().default(''),
});

/** Zod schema for Jira configuration */
const jiraConfigSchema = z.object({
    host: z.string().default(''),
    email: z.string().default(''),
    apiToken: z.string().default(''),
    projectKey: z.string().default(''),
});

/** Zod schema for GitHub configuration */
const githubConfigSchema = z.object({
    token: z.string().default(''),
    owner: z.string().default(''),
    repo: z.string().default(''),
});

/** Zod schema for AI configuration */
const aiConfigSchema = z.object({
    provider: z.enum(['openai', 'anthropic']).default('openai'),
    apiKey: z.string().default(''),
    model: z.string().optional(),
    enabled: z.boolean().default(true),
});

/** Zod schema for Slack configuration */
const slackConfigSchema = z.object({
    botToken: z.string().default(''),
    defaultChannel: z.string().default(''),
    enabled: z.boolean().default(false),
    dmEnabled: z.boolean().default(false),
});

/** Zod schema for monitoring configuration */
const monitoringConfigSchema = z.object({
    cronSchedule: z.string().default('0 */6 * * *'),
    stalledThresholdDays: z.number().int().positive().default(MONITORING_DEFAULTS.STALLED_THRESHOLD_DAYS),
    prReviewStaleDays: z.number().int().positive().default(MONITORING_DEFAULTS.PR_REVIEW_STALE_DAYS),
});

/** Zod schema for output configuration */
const outputConfigSchema = z.object({
    directory: z.string().default('./output'),
    logLevel: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
    writeBackEnabled: z.boolean().default(false),
});

/** Full application config schema */
const configSchema = z.object({
    notion: notionConfigSchema,
    jira: jiraConfigSchema,
    github: githubConfigSchema,
    ai: aiConfigSchema,
    slack: slackConfigSchema,
    monitoring: monitoringConfigSchema,
    output: outputConfigSchema,
});

export type Config = z.infer<typeof configSchema>;

function getEnvOrDefault(key: string, defaultValue: string): string {
    return process.env[key] || defaultValue;
}

export function loadConfig(): Config {
    const raw = {
        notion: {
            apiKey: getEnvOrDefault('NOTION_API_KEY', ''),
            databaseId: getEnvOrDefault('NOTION_DATABASE_ID', ''),
        },
        jira: {
            host: getEnvOrDefault('JIRA_HOST', ''),
            email: getEnvOrDefault('JIRA_EMAIL', ''),
            apiToken: getEnvOrDefault('JIRA_API_TOKEN', ''),
            projectKey: getEnvOrDefault('JIRA_PROJECT_KEY', ''),
        },
        github: {
            token: getEnvOrDefault('GITHUB_TOKEN', ''),
            owner: getEnvOrDefault('GITHUB_OWNER', ''),
            repo: getEnvOrDefault('GITHUB_REPO', ''),
        },
        ai: {
            provider: getEnvOrDefault('AI_PROVIDER', 'openai') as AIProviderType,
            apiKey: getEnvOrDefault('AI_API_KEY', getEnvOrDefault('OPENAI_API_KEY', '')),
            model: getEnvOrDefault('AI_MODEL', '') || undefined,
            enabled: getEnvOrDefault('AI_ENABLED', 'true') === 'true',
        },
        slack: {
            botToken: getEnvOrDefault('SLACK_BOT_TOKEN', ''),
            defaultChannel: getEnvOrDefault('SLACK_CHANNEL', ''),
            enabled: getEnvOrDefault('SLACK_ENABLED', 'false') === 'true',
            dmEnabled: getEnvOrDefault('SLACK_DM_ENABLED', 'false') === 'true',
        },
        monitoring: {
            cronSchedule: getEnvOrDefault('MONITOR_CRON', '0 */6 * * *'),
            stalledThresholdDays: parseInt(getEnvOrDefault('STALLED_THRESHOLD_DAYS', String(MONITORING_DEFAULTS.STALLED_THRESHOLD_DAYS)), 10),
            prReviewStaleDays: parseInt(getEnvOrDefault('PR_REVIEW_STALE_DAYS', String(MONITORING_DEFAULTS.PR_REVIEW_STALE_DAYS)), 10),
        },
        output: {
            directory: getEnvOrDefault('OUTPUT_DIR', './output'),
            logLevel: getEnvOrDefault('LOG_LEVEL', 'info'),
            writeBackEnabled: getEnvOrDefault('WRITE_BACK_ENABLED', 'false') === 'true',
        },
    };

    const result = configSchema.safeParse(raw);
    if (!result.success) {
        const issues = result.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join('; ');
        throw new ConfigurationError(`Invalid configuration: ${issues}`);
    }

    return result.data;
}

/**
 * Validate that configured sources have the required credentials.
 * Only validates fields that are actually set (empty strings skip validation).
 */
export function validateConfig(config: Config): void {
    if (config.notion.apiKey && !config.notion.apiKey.startsWith('secret_') && !config.notion.apiKey.startsWith('ntn_')) {
        throw new ConfigurationError('Notion API key must start with "secret_" or "ntn_"', 'notion.apiKey');
    }

    if (config.jira.host && !config.jira.host.includes('.atlassian.net')) {
        throw new ConfigurationError('Jira host must be a *.atlassian.net domain', 'jira.host');
    }

    if (config.github.token && config.github.token.length < 20) {
        throw new ConfigurationError('GitHub token appears invalid (too short)', 'github.token');
    }
}

/** Check whether a source has all required fields configured */
export function isSourceConfigured(config: Config, source: 'notion' | 'jira' | 'github'): boolean {
    switch (source) {
        case 'notion':
            return !!(config.notion.apiKey && config.notion.databaseId);
        case 'jira':
            return !!(config.jira.host && config.jira.email && config.jira.apiToken && config.jira.projectKey);
        case 'github':
            return !!(config.github.token && config.github.owner && config.github.repo);
    }
}

export const config = loadConfig();
