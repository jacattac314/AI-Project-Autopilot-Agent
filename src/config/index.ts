import dotenv from 'dotenv';
import path from 'path';

dotenv.config();

export type AIProviderType = 'openai' | 'anthropic';

export interface Config {
    // Notion
    notion: {
        apiKey: string;
        databaseId: string;
    };

    // Jira
    jira: {
        host: string;
        email: string;
        apiToken: string;
        projectKey: string;
    };

    // GitHub
    github: {
        token: string;
        owner: string;
        repo: string;
    };

    // AI Provider
    ai: {
        provider: AIProviderType;
        apiKey: string;
        model?: string;
        enabled: boolean;
    };

    // Slack
    slack: {
        botToken: string;
        defaultChannel: string;
        enabled: boolean;
        dmEnabled: boolean;
    };

    // Monitoring
    monitoring: {
        cronSchedule: string;
        stalledThresholdDays: number;
        prReviewStaleDays: number;
    };

    // Output
    output: {
        directory: string;
        logLevel: string;
        writeBackEnabled: boolean;
    };
}

function getEnvOrThrow(key: string): string {
    const value = process.env[key];
    if (!value) {
        throw new Error(`Missing required environment variable: ${key}`);
    }
    return value;
}

function getEnvOrDefault(key: string, defaultValue: string): string {
    return process.env[key] || defaultValue;
}

export function loadConfig(): Config {
    return {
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
            provider: (getEnvOrDefault('AI_PROVIDER', 'openai') as AIProviderType),
            apiKey: getEnvOrDefault('AI_API_KEY', getEnvOrDefault('OPENAI_API_KEY', '')),
            model: getEnvOrDefault('AI_MODEL', ''),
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
            stalledThresholdDays: parseInt(getEnvOrDefault('STALLED_THRESHOLD_DAYS', '3'), 10),
            prReviewStaleDays: parseInt(getEnvOrDefault('PR_REVIEW_STALE_DAYS', '2'), 10),
        },
        output: {
            directory: getEnvOrDefault('OUTPUT_DIR', './output'),
            logLevel: getEnvOrDefault('LOG_LEVEL', 'info'),
            writeBackEnabled: getEnvOrDefault('WRITE_BACK_ENABLED', 'false') === 'true',
        },
    };
}

// Validate config on load (optional - use when ready)
export function validateConfig(config: Config): void {
    // Validate Notion
    if (!config.notion.apiKey.startsWith('secret_') && !config.notion.apiKey.startsWith('ntn_')) {
        console.warn('Warning: Notion API key may be invalid (should start with secret_ or ntn_)');
    }

    // Validate Jira host
    if (!config.jira.host.includes('.atlassian.net')) {
        console.warn('Warning: Jira host may be invalid (expected *.atlassian.net)');
    }

    // Validate GitHub token
    if (config.github.token.length < 20) {
        console.warn('Warning: GitHub token seems too short');
    }
}

export const config = loadConfig();
