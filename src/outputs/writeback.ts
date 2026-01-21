/**
 * Write-back service - Push updates back to source tools
 */

import { NotionClient } from '../clients/notion';
import { JiraClient } from '../clients/jira';
import { GitHubClient } from '../clients/github';
import { WorkItem } from '../models/work-item';
import { Risk } from '../models/risk';
import { logger } from '../utils/logger';

export interface WriteBackConfig {
    enabled: boolean;
    notionClient?: NotionClient;
    jiraClient?: JiraClient;
    githubClient?: GitHubClient;
}

export interface WriteBackResult {
    success: boolean;
    source: string;
    itemId: string;
    message: string;
    error?: string;
}

export class WriteBackService {
    private config: WriteBackConfig;

    constructor(config: WriteBackConfig) {
        this.config = config;
    }

    /**
     * Add a follow-up comment to a work item in its source system
     */
    async addFollowUpComment(
        workItem: WorkItem,
        comment: string
    ): Promise<WriteBackResult> {
        if (!this.config.enabled) {
            return {
                success: false,
                source: workItem.source,
                itemId: workItem.id,
                message: 'Write-back is disabled',
            };
        }

        try {
            switch (workItem.source) {
                case 'notion':
                    return await this.writeToNotion(workItem, comment);
                case 'jira':
                    return await this.writeToJira(workItem, comment);
                case 'github':
                    return await this.writeToGitHub(workItem, comment);
                default:
                    return {
                        success: false,
                        source: workItem.source,
                        itemId: workItem.id,
                        message: `Unknown source: ${workItem.source}`,
                    };
            }
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            logger.error(`Write-back failed for ${workItem.id}:`, error);
            return {
                success: false,
                source: workItem.source,
                itemId: workItem.id,
                message: 'Write-back failed',
                error: errorMessage,
            };
        }
    }

    /**
     * Add a risk tag/label to a work item
     */
    async addRiskLabel(risk: Risk): Promise<WriteBackResult> {
        if (!this.config.enabled) {
            return {
                success: false,
                source: risk.workItem.source,
                itemId: risk.workItemId,
                message: 'Write-back is disabled',
            };
        }

        const label = `risk:${risk.level}`;
        const workItem = risk.workItem;

        try {
            switch (workItem.source) {
                case 'jira':
                    if (this.config.jiraClient) {
                        await this.config.jiraClient.addLabel(workItem.externalId, label);
                        return {
                            success: true,
                            source: 'jira',
                            itemId: workItem.id,
                            message: `Added label: ${label}`,
                        };
                    }
                    break;

                case 'github':
                    if (this.config.githubClient) {
                        await this.config.githubClient.addLabel(workItem.externalId, label);
                        return {
                            success: true,
                            source: 'github',
                            itemId: workItem.id,
                            message: `Added label: ${label}`,
                        };
                    }
                    break;
            }

            return {
                success: false,
                source: workItem.source,
                itemId: workItem.id,
                message: 'Client not configured or source does not support labels',
            };
        } catch (error) {
            const errorMessage = error instanceof Error ? error.message : String(error);
            return {
                success: false,
                source: workItem.source,
                itemId: workItem.id,
                message: 'Failed to add label',
                error: errorMessage,
            };
        }
    }

    /**
     * Batch write comments to multiple items
     */
    async batchWriteComments(
        items: Array<{ workItem: WorkItem; comment: string }>
    ): Promise<WriteBackResult[]> {
        const results: WriteBackResult[] = [];

        for (const { workItem, comment } of items) {
            const result = await this.addFollowUpComment(workItem, comment);
            results.push(result);

            // Small delay to avoid rate limiting
            await this.delay(500);
        }

        const successCount = results.filter((r) => r.success).length;
        logger.info(
            `Batch write complete: ${successCount}/${results.length} successful`
        );

        return results;
    }

    // Private write methods

    private async writeToNotion(
        workItem: WorkItem,
        comment: string
    ): Promise<WriteBackResult> {
        if (!this.config.notionClient) {
            return {
                success: false,
                source: 'notion',
                itemId: workItem.id,
                message: 'Notion client not configured',
            };
        }

        await this.config.notionClient.addComment(workItem.externalId, comment);

        return {
            success: true,
            source: 'notion',
            itemId: workItem.id,
            message: 'Comment added to Notion page',
        };
    }

    private async writeToJira(
        workItem: WorkItem,
        comment: string
    ): Promise<WriteBackResult> {
        if (!this.config.jiraClient) {
            return {
                success: false,
                source: 'jira',
                itemId: workItem.id,
                message: 'Jira client not configured',
            };
        }

        await this.config.jiraClient.addComment(workItem.externalId, comment);

        return {
            success: true,
            source: 'jira',
            itemId: workItem.id,
            message: 'Comment added to Jira issue',
        };
    }

    private async writeToGitHub(
        workItem: WorkItem,
        comment: string
    ): Promise<WriteBackResult> {
        if (!this.config.githubClient) {
            return {
                success: false,
                source: 'github',
                itemId: workItem.id,
                message: 'GitHub client not configured',
            };
        }

        await this.config.githubClient.addComment(workItem.externalId, comment);

        return {
            success: true,
            source: 'github',
            itemId: workItem.id,
            message: 'Comment added to GitHub issue/PR',
        };
    }

    private delay(ms: number): Promise<void> {
        return new Promise((resolve) => setTimeout(resolve, ms));
    }
}
