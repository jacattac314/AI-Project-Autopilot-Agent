/**
 * Notion API client for fetching project/task data
 */

import { Client } from '@notionhq/client';
import {
    WorkItem,
    WorkItemSource,
    createWorkItemId,
    normalizeStatus,
    normalizePriority
} from '../models/work-item';
import { logger } from '../utils/logger';

export interface NotionClientConfig {
    apiKey: string;
    databaseId: string;
}

export class NotionClient {
    private client: Client;
    private databaseId: string;

    constructor(config: NotionClientConfig) {
        this.client = new Client({ auth: config.apiKey });
        this.databaseId = config.databaseId;
    }

    /**
     * Fetch all work items from the configured database
     */
    async fetchWorkItems(): Promise<WorkItem[]> {
        logger.info('Fetching work items from Notion...');

        try {
            const items: WorkItem[] = [];
            let cursor: string | undefined;

            do {
                const response = await this.client.databases.query({
                    database_id: this.databaseId,
                    start_cursor: cursor,
                    page_size: 100,
                });

                for (const page of response.results) {
                    if ('properties' in page) {
                        const workItem = this.parsePageToWorkItem(page);
                        if (workItem) {
                            items.push(workItem);
                        }
                    }
                }

                cursor = response.has_more ? response.next_cursor ?? undefined : undefined;
            } while (cursor);

            logger.info(`Fetched ${items.length} work items from Notion`);
            return items;
        } catch (error) {
            logger.error('Failed to fetch from Notion:', error);
            throw error;
        }
    }

    /**
     * Parse a Notion page into a WorkItem
     */
    private parsePageToWorkItem(page: any): WorkItem | null {
        try {
            const props = page.properties;

            // Extract title (find the title property)
            let title = 'Untitled';
            for (const key of Object.keys(props)) {
                if (props[key].type === 'title' && props[key].title?.length > 0) {
                    title = props[key].title.map((t: any) => t.plain_text).join('');
                    break;
                }
            }

            // Extract status
            let status = 'todo';
            if (props.Status?.status?.name) {
                status = props.Status.status.name;
            } else if (props.Status?.select?.name) {
                status = props.Status.select.name;
            }

            // Extract assignee
            let assignee: string | undefined;
            let assigneeEmail: string | undefined;
            if (props.Assignee?.people?.[0]) {
                assignee = props.Assignee.people[0].name;
                assigneeEmail = props.Assignee.people[0].person?.email;
            } else if (props.Owner?.people?.[0]) {
                assignee = props.Owner.people[0].name;
                assigneeEmail = props.Owner.people[0].person?.email;
            }

            // Extract dates
            const dueDate = props['Due Date']?.date?.start
                ? new Date(props['Due Date'].date.start)
                : props.Due?.date?.start
                    ? new Date(props.Due.date.start)
                    : undefined;

            // Extract priority
            const priorityValue = props.Priority?.select?.name || props.Priority?.status?.name;

            // Extract labels/tags
            const labels: string[] = [];
            if (props.Tags?.multi_select) {
                labels.push(...props.Tags.multi_select.map((t: any) => t.name));
            }
            if (props.Labels?.multi_select) {
                labels.push(...props.Labels.multi_select.map((t: any) => t.name));
            }

            const source: WorkItemSource = 'notion';

            return {
                id: createWorkItemId(source, page.id),
                externalId: page.id,
                source,
                url: page.url,
                title,
                type: this.inferType(props, labels),
                status: normalizeStatus(status, source),
                priority: normalizePriority(priorityValue),
                assignee,
                assigneeEmail,
                createdAt: new Date(page.created_time),
                updatedAt: new Date(page.last_edited_time),
                dueDate,
                labels,
                raw: page,
            };
        } catch (error) {
            logger.warn(`Failed to parse Notion page ${page.id}:`, error);
            return null;
        }
    }

    /**
     * Infer work item type from properties
     */
    private inferType(props: any, labels: string[]): WorkItem['type'] {
        const typeValue = props.Type?.select?.name?.toLowerCase() || '';
        const allLabels = labels.join(' ').toLowerCase();

        if (typeValue.includes('bug') || allLabels.includes('bug')) return 'bug';
        if (typeValue.includes('epic') || allLabels.includes('epic')) return 'epic';
        if (typeValue.includes('story') || allLabels.includes('story')) return 'story';
        if (typeValue.includes('issue')) return 'issue';

        return 'task';
    }

    /**
     * Test the connection to Notion
     */
    async testConnection(): Promise<boolean> {
        try {
            await this.client.databases.retrieve({ database_id: this.databaseId });
            logger.info('Notion connection successful');
            return true;
        } catch (error) {
            logger.error('Notion connection failed:', error);
            return false;
        }
    }

    /**
     * Add a comment to a Notion page
     */
    async addComment(pageId: string, content: string): Promise<void> {
        try {
            await this.client.comments.create({
                parent: { page_id: pageId },
                rich_text: [
                    {
                        type: 'text',
                        text: { content },
                    },
                ],
            });
            logger.debug(`Added comment to Notion page ${pageId}`);
        } catch (error) {
            logger.error(`Failed to add comment to Notion page ${pageId}:`, error);
            throw error;
        }
    }
}
