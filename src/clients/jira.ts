/**
 * Jira API client for fetching issues and sprint data
 */

import axios, { AxiosInstance } from 'axios';
import {
    WorkItem,
    WorkItemSource,
    createWorkItemId,
    normalizeStatus,
    normalizePriority
} from '../models/work-item';
import { logger } from '../utils/logger';

export interface JiraClientConfig {
    host: string;
    email: string;
    apiToken: string;
    projectKey: string;
}

interface JiraIssue {
    id: string;
    key: string;
    self: string;
    fields: {
        summary: string;
        description?: string;
        status: { name: string };
        priority?: { name: string };
        issuetype: { name: string };
        assignee?: { displayName: string; emailAddress: string };
        reporter?: { displayName: string };
        created: string;
        updated: string;
        duedate?: string;
        labels: string[];
        sprint?: { name: string };
        parent?: { key: string };
        issuelinks?: Array<{
            type: { inward: string; outward: string };
            inwardIssue?: { key: string };
            outwardIssue?: { key: string };
        }>;
    };
}

export class JiraClient {
    private api: AxiosInstance;
    private projectKey: string;
    private baseUrl: string;

    constructor(config: JiraClientConfig) {
        this.projectKey = config.projectKey;
        this.baseUrl = `https://${config.host}`;

        const auth = Buffer.from(`${config.email}:${config.apiToken}`).toString('base64');

        this.api = axios.create({
            baseURL: `${this.baseUrl}/rest/api/3`,
            headers: {
                'Authorization': `Basic ${auth}`,
                'Accept': 'application/json',
                'Content-Type': 'application/json',
            },
        });
    }

    /**
     * Fetch all work items from the configured project
     */
    async fetchWorkItems(): Promise<WorkItem[]> {
        logger.info(`Fetching work items from Jira project ${this.projectKey}...`);

        try {
            const items: WorkItem[] = [];
            let startAt = 0;
            const maxResults = 100;
            let total = 0;

            do {
                const jql = `project = ${this.projectKey} ORDER BY updated DESC`;
                const response = await this.api.get('/search', {
                    params: {
                        jql,
                        startAt,
                        maxResults,
                        fields: 'summary,description,status,priority,issuetype,assignee,reporter,created,updated,duedate,labels,sprint,parent,issuelinks',
                    },
                });

                total = response.data.total;
                const issues: JiraIssue[] = response.data.issues;

                for (const issue of issues) {
                    const workItem = this.parseIssueToWorkItem(issue);
                    items.push(workItem);
                }

                startAt += maxResults;
            } while (startAt < total);

            logger.info(`Fetched ${items.length} work items from Jira`);
            return items;
        } catch (error) {
            logger.error('Failed to fetch from Jira:', error);
            throw error;
        }
    }

    /**
     * Fetch current sprint information
     */
    async fetchActiveSprint(): Promise<{ id: number; name: string; startDate?: Date; endDate?: Date } | null> {
        try {
            // First, get the board ID for the project
            const boardsResponse = await this.api.get('/board', {
                params: { projectKeyOrId: this.projectKey },
            });

            if (!boardsResponse.data.values?.length) {
                return null;
            }

            const boardId = boardsResponse.data.values[0].id;

            // Then get active sprints
            const sprintResponse = await this.api.get(`/board/${boardId}/sprint`, {
                params: { state: 'active' },
            });

            if (!sprintResponse.data.values?.length) {
                return null;
            }

            const sprint = sprintResponse.data.values[0];
            return {
                id: sprint.id,
                name: sprint.name,
                startDate: sprint.startDate ? new Date(sprint.startDate) : undefined,
                endDate: sprint.endDate ? new Date(sprint.endDate) : undefined,
            };
        } catch (error) {
            logger.warn('Failed to fetch active sprint:', error);
            return null;
        }
    }

    /**
     * Parse a Jira issue into a WorkItem
     */
    private parseIssueToWorkItem(issue: JiraIssue): WorkItem {
        const source: WorkItemSource = 'jira';
        const fields = issue.fields;

        // Parse blockers from issue links
        const blockedBy: string[] = [];
        const blocks: string[] = [];

        if (fields.issuelinks) {
            for (const link of fields.issuelinks) {
                if (link.type.inward.toLowerCase().includes('blocked')) {
                    if (link.inwardIssue) blockedBy.push(link.inwardIssue.key);
                    if (link.outwardIssue) blocks.push(link.outwardIssue.key);
                }
            }
        }

        return {
            id: createWorkItemId(source, issue.key),
            externalId: issue.key,
            source,
            url: `${this.baseUrl}/browse/${issue.key}`,
            title: fields.summary,
            description: typeof fields.description === 'string' ? fields.description : undefined,
            type: this.mapIssueType(fields.issuetype.name),
            status: normalizeStatus(fields.status.name, source),
            priority: normalizePriority(fields.priority?.name),
            assignee: fields.assignee?.displayName,
            assigneeEmail: fields.assignee?.emailAddress,
            reporter: fields.reporter?.displayName,
            createdAt: new Date(fields.created),
            updatedAt: new Date(fields.updated),
            dueDate: fields.duedate ? new Date(fields.duedate) : undefined,
            labels: fields.labels,
            sprintName: fields.sprint?.name,
            parentId: fields.parent?.key,
            blockedBy,
            blocks,
            raw: issue,
        };
    }

    /**
     * Map Jira issue type to WorkItem type
     */
    private mapIssueType(jiraType: string): WorkItem['type'] {
        const typeLower = jiraType.toLowerCase();

        if (typeLower.includes('bug')) return 'bug';
        if (typeLower.includes('epic')) return 'epic';
        if (typeLower.includes('story')) return 'story';
        if (typeLower.includes('task') || typeLower.includes('sub-task')) return 'task';

        return 'issue';
    }

    /**
     * Test the connection to Jira
     */
    async testConnection(): Promise<boolean> {
        try {
            await this.api.get('/myself');
            logger.info('Jira connection successful');
            return true;
        } catch (error) {
            logger.error('Jira connection failed:', error);
            return false;
        }
    }

    /**
     * Add a comment to a Jira issue
     */
    async addComment(issueKey: string, content: string): Promise<void> {
        try {
            await this.api.post(`/issue/${issueKey}/comment`, {
                body: {
                    type: 'doc',
                    version: 1,
                    content: [
                        {
                            type: 'paragraph',
                            content: [
                                {
                                    type: 'text',
                                    text: content,
                                },
                            ],
                        },
                    ],
                },
            });
            logger.debug(`Added comment to Jira issue ${issueKey}`);
        } catch (error) {
            logger.error(`Failed to add comment to Jira issue ${issueKey}:`, error);
            throw error;
        }
    }

    /**
     * Add a label to a Jira issue
     */
    async addLabel(issueKey: string, label: string): Promise<void> {
        try {
            await this.api.put(`/issue/${issueKey}`, {
                update: {
                    labels: [{ add: label }],
                },
            });
            logger.debug(`Added label "${label}" to Jira issue ${issueKey}`);
        } catch (error) {
            logger.error(`Failed to add label to Jira issue ${issueKey}:`, error);
            throw error;
        }
    }
}
