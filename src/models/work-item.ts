/**
 * Unified work item model that normalizes data from Notion, Jira, and GitHub
 */

export type WorkItemSource = 'notion' | 'jira' | 'github';
export type WorkItemType = 'task' | 'story' | 'bug' | 'epic' | 'issue' | 'pull_request';
export type WorkItemStatus = 'todo' | 'in_progress' | 'blocked' | 'in_review' | 'done';

export interface WorkItem {
    // Identifiers
    id: string;
    externalId: string;
    source: WorkItemSource;
    url: string;

    // Core properties
    title: string;
    description?: string;
    type: WorkItemType;
    status: WorkItemStatus;
    priority?: 'low' | 'medium' | 'high' | 'critical';

    // People
    assignee?: string;
    assigneeEmail?: string;
    reporter?: string;
    reviewers?: string[];

    // Dates
    createdAt: Date;
    updatedAt: Date;
    dueDate?: Date;
    startedAt?: Date;
    completedAt?: Date;

    // Sprint/Project
    projectName?: string;
    sprintName?: string;
    labels?: string[];

    // Relationships
    parentId?: string;
    blockedBy?: string[];
    blocks?: string[];

    // Raw data for source-specific processing
    raw?: unknown;
}

/**
 * Create a unique ID for a work item across sources
 */
export function createWorkItemId(source: WorkItemSource, externalId: string): string {
    return `${source}:${externalId}`;
}

/**
 * Normalize status from various sources
 */
export function normalizeStatus(status: string, source: WorkItemSource): WorkItemStatus {
    const statusLower = status.toLowerCase();

    // Common mappings
    if (['done', 'closed', 'completed', 'merged', 'resolved'].some(s => statusLower.includes(s))) {
        return 'done';
    }
    if (['blocked', 'waiting', 'on hold'].some(s => statusLower.includes(s))) {
        return 'blocked';
    }
    if (['review', 'awaiting', 'pending'].some(s => statusLower.includes(s))) {
        return 'in_review';
    }
    if (['progress', 'active', 'started', 'doing', 'open'].some(s => statusLower.includes(s))) {
        return 'in_progress';
    }

    return 'todo';
}

/**
 * Normalize priority from various sources
 */
export function normalizePriority(priority: string | number | undefined): 'low' | 'medium' | 'high' | 'critical' | undefined {
    if (!priority) return undefined;

    if (typeof priority === 'number') {
        if (priority >= 4) return 'low';
        if (priority === 3) return 'medium';
        if (priority === 2) return 'high';
        return 'critical';
    }

    const priorityLower = priority.toLowerCase();
    if (['critical', 'highest', 'blocker', 'p0'].some(p => priorityLower.includes(p))) return 'critical';
    if (['high', 'p1'].some(p => priorityLower.includes(p))) return 'high';
    if (['medium', 'normal', 'p2'].some(p => priorityLower.includes(p))) return 'medium';
    return 'low';
}
