/**
 * Slack Notifier - Send notifications and digests to Slack
 */

import { WebClient, ChatPostMessageArguments } from '@slack/web-api';
import { logger } from '../utils/logger';
import { Risk, RiskLevel } from '../models/risk';
import { WorkItem } from '../models/work-item';

export interface SlackConfig {
    botToken: string;
    defaultChannel: string;
    dmEnabled?: boolean;
    threadReplies?: boolean;
}

export interface SlackMessage {
    channel: string;
    text: string;
    blocks?: any[];
    threadTs?: string;
}

export class SlackNotifier {
    private client: WebClient;
    private config: SlackConfig;

    constructor(config: SlackConfig) {
        this.config = config;
        this.client = new WebClient(config.botToken);
    }

    /**
     * Send a simple text message
     */
    async sendMessage(message: SlackMessage): Promise<string | undefined> {
        try {
            const result = await this.client.chat.postMessage({
                channel: message.channel,
                text: message.text,
                blocks: message.blocks,
                thread_ts: message.threadTs,
            } as ChatPostMessageArguments);

            logger.debug(`Slack message sent to ${message.channel}`);
            return result.ts;
        } catch (error) {
            logger.error('Failed to send Slack message:', error);
            throw error;
        }
    }

    /**
     * Send a daily digest of risks and follow-ups
     */
    async sendDailyDigest(
        risks: Risk[],
        options?: { channel?: string }
    ): Promise<void> {
        const channel = options?.channel || this.config.defaultChannel;

        const criticalRisks = risks.filter((r) => r.level === 'critical');
        const highRisks = risks.filter((r) => r.level === 'high');
        const mediumRisks = risks.filter((r) => r.level === 'medium');

        const blocks = [
            {
                type: 'header',
                text: {
                    type: 'plain_text',
                    text: '📊 Daily Project Health Digest',
                    emoji: true,
                },
            },
            {
                type: 'section',
                text: {
                    type: 'mrkdwn',
                    text: `*${new Date().toLocaleDateString('en-US', {
                        weekday: 'long',
                        month: 'long',
                        day: 'numeric',
                    })}*`,
                },
            },
            {
                type: 'divider',
            },
            {
                type: 'section',
                fields: [
                    {
                        type: 'mrkdwn',
                        text: `*🔴 Critical*\n${criticalRisks.length}`,
                    },
                    {
                        type: 'mrkdwn',
                        text: `*🟠 High*\n${highRisks.length}`,
                    },
                    {
                        type: 'mrkdwn',
                        text: `*🟡 Medium*\n${mediumRisks.length}`,
                    },
                    {
                        type: 'mrkdwn',
                        text: `*📈 Total*\n${risks.length}`,
                    },
                ],
            },
        ];

        // Add critical items detail
        if (criticalRisks.length > 0) {
            blocks.push(
                { type: 'divider' } as any,
                {
                    type: 'section',
                    text: {
                        type: 'mrkdwn',
                        text: '*🚨 Critical Items Requiring Attention:*',
                    },
                } as any
            );

            for (const risk of criticalRisks.slice(0, 5)) {
                blocks.push({
                    type: 'section',
                    text: {
                        type: 'mrkdwn',
                        text: `• *<${risk.workItem.url}|${risk.workItem.title}>*\n  └ ${risk.description}`,
                    },
                } as any);
            }

            if (criticalRisks.length > 5) {
                blocks.push({
                    type: 'context',
                    elements: [
                        {
                            type: 'mrkdwn',
                            text: `_... and ${criticalRisks.length - 5} more critical items_`,
                        },
                    ],
                } as any);
            }
        }

        // Add action buttons
        blocks.push(
            { type: 'divider' } as any,
            {
                type: 'actions',
                elements: [
                    {
                        type: 'button',
                        text: {
                            type: 'plain_text',
                            text: '📄 View Full Report',
                            emoji: true,
                        },
                        action_id: 'view_report',
                    },
                    {
                        type: 'button',
                        text: {
                            type: 'plain_text',
                            text: '🔄 Run Analysis Now',
                            emoji: true,
                        },
                        action_id: 'run_analysis',
                    },
                ],
            } as any
        );

        await this.sendMessage({
            channel,
            text: `Daily Digest: ${criticalRisks.length} critical, ${highRisks.length} high risk items`,
            blocks,
        });

        logger.info(`Daily digest sent to ${channel}`);
    }

    /**
     * Send an alert for a specific high-priority risk
     */
    async sendRiskAlert(risk: Risk, options?: { channel?: string }): Promise<void> {
        const channel = options?.channel || this.config.defaultChannel;

        const levelEmoji: Record<RiskLevel, string> = {
            critical: '🚨',
            high: '🔴',
            medium: '🟡',
            low: '🟢',
        };

        const blocks = [
            {
                type: 'section',
                text: {
                    type: 'mrkdwn',
                    text: `${levelEmoji[risk.level]} *${risk.level.toUpperCase()} RISK ALERT*`,
                },
            },
            {
                type: 'section',
                text: {
                    type: 'mrkdwn',
                    text: `*<${risk.workItem.url}|${risk.workItem.title}>*\n${risk.description}`,
                },
            },
            {
                type: 'section',
                fields: [
                    {
                        type: 'mrkdwn',
                        text: `*Source:*\n${risk.workItem.source.toUpperCase()}`,
                    },
                    {
                        type: 'mrkdwn',
                        text: `*Assignee:*\n${risk.workItem.assignee || '_Unassigned_'}`,
                    },
                    {
                        type: 'mrkdwn',
                        text: `*Risk Score:*\n${risk.score}/100`,
                    },
                    {
                        type: 'mrkdwn',
                        text: `*Category:*\n${risk.category.replace(/_/g, ' ')}`,
                    },
                ],
            },
        ];

        if (risk.suggestedActions.length > 0) {
            blocks.push({
                type: 'section',
                text: {
                    type: 'mrkdwn',
                    text:
                        '*Suggested Actions:*\n' +
                        risk.suggestedActions.map((a) => `• ${a}`).join('\n'),
                },
            } as any);
        }

        await this.sendMessage({
            channel,
            text: `${levelEmoji[risk.level]} ${risk.level.toUpperCase()}: ${risk.workItem.title}`,
            blocks,
        });
    }

    /**
     * Send a follow-up message to a user via DM
     */
    async sendFollowUpDM(
        userId: string,
        workItem: WorkItem,
        message: string
    ): Promise<void> {
        if (!this.config.dmEnabled) {
            logger.debug('DMs disabled, skipping');
            return;
        }

        try {
            // Open a DM channel with the user
            const result = await this.client.conversations.open({
                users: userId,
            });

            if (result.channel?.id) {
                await this.sendMessage({
                    channel: result.channel.id,
                    text: message,
                    blocks: [
                        {
                            type: 'section',
                            text: {
                                type: 'mrkdwn',
                                text: message,
                            },
                        },
                        {
                            type: 'context',
                            elements: [
                                {
                                    type: 'mrkdwn',
                                    text: `📌 <${workItem.url}|View in ${workItem.source.toUpperCase()}>`,
                                },
                            ],
                        },
                    ],
                });

                logger.info(`Follow-up DM sent to user ${userId}`);
            }
        } catch (error) {
            logger.error(`Failed to send DM to ${userId}:`, error);
        }
    }

    /**
     * Send sprint summary to a channel
     */
    async sendSprintSummary(
        summary: {
            sprintName: string;
            completed: number;
            inProgress: number;
            blocked: number;
            velocity: number;
            narrative: string;
        },
        options?: { channel?: string }
    ): Promise<void> {
        const channel = options?.channel || this.config.defaultChannel;

        const blocks = [
            {
                type: 'header',
                text: {
                    type: 'plain_text',
                    text: `📈 Sprint Summary: ${summary.sprintName}`,
                    emoji: true,
                },
            },
            {
                type: 'section',
                fields: [
                    {
                        type: 'mrkdwn',
                        text: `*✅ Completed*\n${summary.completed}`,
                    },
                    {
                        type: 'mrkdwn',
                        text: `*🔄 In Progress*\n${summary.inProgress}`,
                    },
                    {
                        type: 'mrkdwn',
                        text: `*🚫 Blocked*\n${summary.blocked}`,
                    },
                    {
                        type: 'mrkdwn',
                        text: `*⚡ Velocity*\n${summary.velocity} pts`,
                    },
                ],
            },
            {
                type: 'divider',
            },
            {
                type: 'section',
                text: {
                    type: 'mrkdwn',
                    text: summary.narrative,
                },
            },
        ];

        await this.sendMessage({
            channel,
            text: `Sprint Summary: ${summary.sprintName}`,
            blocks,
        });

        logger.info(`Sprint summary sent to ${channel}`);
    }

    /**
     * Test Slack connection
     */
    async testConnection(): Promise<boolean> {
        try {
            const result = await this.client.auth.test();
            logger.info(`Slack connected as: ${result.user}`);
            return true;
        } catch (error) {
            logger.error('Slack connection test failed:', error);
            return false;
        }
    }

    /**
     * Look up Slack user ID by email
     */
    async getUserIdByEmail(email: string): Promise<string | undefined> {
        try {
            const result = await this.client.users.lookupByEmail({ email });
            return result.user?.id;
        } catch (error) {
            logger.debug(`Could not find Slack user for email: ${email}`);
            return undefined;
        }
    }
}
