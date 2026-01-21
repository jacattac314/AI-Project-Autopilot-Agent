/**
 * GitHub API client for fetching issues and pull requests
 */

import { Octokit } from 'octokit';
import {
    WorkItem,
    WorkItemSource,
    createWorkItemId,
    normalizeStatus
} from '../models/work-item';
import { logger } from '../utils/logger';

export interface GitHubClientConfig {
    token: string;
    owner: string;
    repo: string;
}

export class GitHubClient {
    private octokit: Octokit;
    private owner: string;
    private repo: string;

    constructor(config: GitHubClientConfig) {
        this.octokit = new Octokit({ auth: config.token });
        this.owner = config.owner;
        this.repo = config.repo;
    }

    /**
     * Fetch all open issues and pull requests
     */
    async fetchWorkItems(): Promise<WorkItem[]> {
        logger.info(`Fetching work items from GitHub ${this.owner}/${this.repo}...`);

        try {
            const items: WorkItem[] = [];

            // Fetch issues
            const issues = await this.fetchIssues();
            items.push(...issues);

            // Fetch pull requests
            const prs = await this.fetchPullRequests();
            items.push(...prs);

            logger.info(`Fetched ${items.length} work items from GitHub`);
            return items;
        } catch (error) {
            logger.error('Failed to fetch from GitHub:', error);
            throw error;
        }
    }

    /**
     * Fetch all open issues
     */
    private async fetchIssues(): Promise<WorkItem[]> {
        const items: WorkItem[] = [];
        let page = 1;
        const perPage = 100;

        while (true) {
            const response = await this.octokit.rest.issues.listForRepo({
                owner: this.owner,
                repo: this.repo,
                state: 'open',
                per_page: perPage,
                page,
            });

            if (response.data.length === 0) break;

            for (const issue of response.data) {
                // Skip pull requests (they have a pull_request property)
                if ('pull_request' in issue && issue.pull_request) continue;

                items.push(this.parseIssueToWorkItem(issue));
            }

            if (response.data.length < perPage) break;
            page++;
        }

        return items;
    }

    /**
     * Fetch all open pull requests
     */
    private async fetchPullRequests(): Promise<WorkItem[]> {
        const items: WorkItem[] = [];
        let page = 1;
        const perPage = 100;

        while (true) {
            const response = await this.octokit.rest.pulls.list({
                owner: this.owner,
                repo: this.repo,
                state: 'open',
                per_page: perPage,
                page,
            });

            if (response.data.length === 0) break;

            for (const pr of response.data) {
                items.push(await this.parsePRToWorkItem(pr));
            }

            if (response.data.length < perPage) break;
            page++;
        }

        return items;
    }

    /**
     * Parse a GitHub issue into a WorkItem
     */
    private parseIssueToWorkItem(issue: any): WorkItem {
        const source: WorkItemSource = 'github';
        const labels = issue.labels.map((l: any) => typeof l === 'string' ? l : l.name);

        // Determine status from labels and state
        let status = 'todo';
        if (labels.some((l: string) => l.toLowerCase().includes('in progress') || l.toLowerCase().includes('wip'))) {
            status = 'in_progress';
        } else if (labels.some((l: string) => l.toLowerCase().includes('blocked'))) {
            status = 'blocked';
        } else if (labels.some((l: string) => l.toLowerCase().includes('review'))) {
            status = 'in_review';
        }

        // Determine type
        let type: WorkItem['type'] = 'issue';
        if (labels.some((l: string) => l.toLowerCase().includes('bug'))) {
            type = 'bug';
        } else if (labels.some((l: string) => l.toLowerCase().includes('enhancement') || l.toLowerCase().includes('feature'))) {
            type = 'story';
        }

        // Determine priority
        let priority: WorkItem['priority'] = undefined;
        if (labels.some((l: string) => l.toLowerCase().includes('critical') || l.toLowerCase().includes('p0'))) {
            priority = 'critical';
        } else if (labels.some((l: string) => l.toLowerCase().includes('high') || l.toLowerCase().includes('p1'))) {
            priority = 'high';
        } else if (labels.some((l: string) => l.toLowerCase().includes('medium') || l.toLowerCase().includes('p2'))) {
            priority = 'medium';
        } else if (labels.some((l: string) => l.toLowerCase().includes('low') || l.toLowerCase().includes('p3'))) {
            priority = 'low';
        }

        return {
            id: createWorkItemId(source, `issue-${issue.number}`),
            externalId: `issue-${issue.number}`,
            source,
            url: issue.html_url,
            title: issue.title,
            description: issue.body || undefined,
            type,
            status: normalizeStatus(status, source),
            priority,
            assignee: issue.assignees?.[0]?.login,
            reporter: issue.user?.login,
            createdAt: new Date(issue.created_at),
            updatedAt: new Date(issue.updated_at),
            labels,
            raw: issue,
        };
    }

    /**
     * Parse a GitHub PR into a WorkItem
     */
    private async parsePRToWorkItem(pr: any): Promise<WorkItem> {
        const source: WorkItemSource = 'github';
        const labels = pr.labels.map((l: any) => typeof l === 'string' ? l : l.name);

        // Get review info
        let reviewers: string[] = [];
        try {
            const reviewsResponse = await this.octokit.rest.pulls.listRequestedReviewers({
                owner: this.owner,
                repo: this.repo,
                pull_number: pr.number,
            });
            reviewers = reviewsResponse.data.users.map((u: any) => u.login);
        } catch {
            // Ignore review fetch errors
        }

        // Determine status
        let status = 'in_review';
        if (pr.draft) {
            status = 'in_progress';
        }

        return {
            id: createWorkItemId(source, `pr-${pr.number}`),
            externalId: `pr-${pr.number}`,
            source,
            url: pr.html_url,
            title: pr.title,
            description: pr.body || undefined,
            type: 'pull_request',
            status: normalizeStatus(status, source),
            assignee: pr.assignees?.[0]?.login || pr.user?.login,
            reporter: pr.user?.login,
            reviewers,
            createdAt: new Date(pr.created_at),
            updatedAt: new Date(pr.updated_at),
            labels,
            raw: pr,
        };
    }

    /**
     * Get recent commits for a branch
     */
    async getRecentCommits(branch: string = 'main', days: number = 7): Promise<number> {
        try {
            const since = new Date();
            since.setDate(since.getDate() - days);

            const response = await this.octokit.rest.repos.listCommits({
                owner: this.owner,
                repo: this.repo,
                sha: branch,
                since: since.toISOString(),
                per_page: 100,
            });

            return response.data.length;
        } catch {
            return 0;
        }
    }

    /**
     * Test the connection to GitHub
     */
    async testConnection(): Promise<boolean> {
        try {
            await this.octokit.rest.repos.get({
                owner: this.owner,
                repo: this.repo,
            });
            logger.info('GitHub connection successful');
            return true;
        } catch (error) {
            logger.error('GitHub connection failed:', error);
            return false;
        }
    }

    /**
     * Add a comment to a GitHub issue or PR
     * @param itemId - Format: "issue-123" or "pr-123"
     */
    async addComment(itemId: string, content: string): Promise<void> {
        try {
            // Extract the number from itemId (e.g., "issue-123" -> 123)
            const match = itemId.match(/(?:issue|pr)-(\d+)/);
            if (!match) {
                throw new Error(`Invalid item ID format: ${itemId}`);
            }
            const issueNumber = parseInt(match[1], 10);

            await this.octokit.rest.issues.createComment({
                owner: this.owner,
                repo: this.repo,
                issue_number: issueNumber,
                body: content,
            });
            logger.debug(`Added comment to GitHub ${itemId}`);
        } catch (error) {
            logger.error(`Failed to add comment to GitHub ${itemId}:`, error);
            throw error;
        }
    }

    /**
     * Add a label to a GitHub issue or PR
     * @param itemId - Format: "issue-123" or "pr-123"
     */
    async addLabel(itemId: string, label: string): Promise<void> {
        try {
            // Extract the number from itemId
            const match = itemId.match(/(?:issue|pr)-(\d+)/);
            if (!match) {
                throw new Error(`Invalid item ID format: ${itemId}`);
            }
            const issueNumber = parseInt(match[1], 10);

            await this.octokit.rest.issues.addLabels({
                owner: this.owner,
                repo: this.repo,
                issue_number: issueNumber,
                labels: [label],
            });
            logger.debug(`Added label "${label}" to GitHub ${itemId}`);
        } catch (error) {
            logger.error(`Failed to add label to GitHub ${itemId}:`, error);
            throw error;
        }
    }
}
