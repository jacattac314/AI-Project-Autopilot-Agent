/**
 * Demo Mode - Generate sample data for testing without API credentials
 */

import { WorkItem } from '../models/work-item';
import { Risk, RiskCategory, RiskLevel } from '../models/risk';

const SAMPLE_NAMES = ['Sarah Chen', 'Mike Rodriguez', 'Alex Kim', 'Jordan Taylor', 'Casey Brown'];
const SAMPLE_STATUSES: WorkItem['status'][] = ['todo', 'in_progress', 'blocked', 'in_review', 'done'];

function randomChoice<T>(arr: T[]): T {
    return arr[Math.floor(Math.random() * arr.length)];
}

function randomDate(daysAgo: number): Date {
    const date = new Date();
    date.setDate(date.getDate() - Math.floor(Math.random() * daysAgo));
    return date;
}

export function generateSampleWorkItems(): WorkItem[] {
    const items: WorkItem[] = [
        // Notion items
        {
            id: 'notion:page-1',
            externalId: 'page-1',
            source: 'notion',
            url: 'https://notion.so/project/page-1',
            title: 'Design system documentation',
            type: 'task',
            status: 'in_progress',
            priority: 'high',
            assignee: 'Sarah Chen',
            createdAt: randomDate(30),
            updatedAt: randomDate(5),
            labels: ['documentation', 'design'],
        },
        {
            id: 'notion:page-2',
            externalId: 'page-2',
            source: 'notion',
            url: 'https://notion.so/project/page-2',
            title: 'User research synthesis',
            type: 'task',
            status: 'blocked',
            priority: 'medium',
            assignee: 'Mike Rodriguez',
            createdAt: randomDate(20),
            updatedAt: randomDate(8),
            blockedBy: ['Waiting for survey results'],
            labels: ['research'],
        },
        {
            id: 'notion:page-3',
            externalId: 'page-3',
            source: 'notion',
            url: 'https://notion.so/project/page-3',
            title: 'Q1 roadmap planning',
            type: 'task',
            status: 'done',
            priority: 'critical',
            assignee: 'Casey Brown',
            createdAt: randomDate(45),
            updatedAt: randomDate(2),
            completedAt: randomDate(2),
            labels: ['planning'],
        },

        // Jira items
        {
            id: 'jira:PROJ-101',
            externalId: 'PROJ-101',
            source: 'jira',
            url: 'https://company.atlassian.net/browse/PROJ-101',
            title: 'Implement OAuth 2.0 flow',
            type: 'story',
            status: 'in_progress',
            priority: 'critical',
            assignee: 'Alex Kim',
            createdAt: randomDate(14),
            updatedAt: randomDate(7),
            sprintName: 'Sprint 24',
            dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000), // 3 days from now
            labels: ['security', 'auth'],
        },
        {
            id: 'jira:PROJ-102',
            externalId: 'PROJ-102',
            source: 'jira',
            url: 'https://company.atlassian.net/browse/PROJ-102',
            title: 'Fix payment processing timeout',
            type: 'bug',
            status: 'blocked',
            priority: 'critical',
            assignee: 'Jordan Taylor',
            createdAt: randomDate(10),
            updatedAt: randomDate(6),
            blockedBy: ['PROJ-99', 'PROJ-100'],
            sprintName: 'Sprint 24',
            labels: ['payments', 'critical-bug'],
        },
        {
            id: 'jira:PROJ-103',
            externalId: 'PROJ-103',
            source: 'jira',
            url: 'https://company.atlassian.net/browse/PROJ-103',
            title: 'Database migration script',
            type: 'task',
            status: 'in_progress',
            priority: 'high',
            assignee: 'Sarah Chen',
            createdAt: randomDate(7),
            updatedAt: randomDate(4),
            sprintName: 'Sprint 24',
            labels: ['infrastructure', 'database'],
        },
        {
            id: 'jira:PROJ-104',
            externalId: 'PROJ-104',
            source: 'jira',
            url: 'https://company.atlassian.net/browse/PROJ-104',
            title: 'Add unit tests for auth module',
            type: 'task',
            status: 'todo',
            priority: 'medium',
            assignee: undefined,
            createdAt: randomDate(5),
            updatedAt: randomDate(4),
            sprintName: 'Sprint 24',
            labels: ['testing'],
        },

        // GitHub items
        {
            id: 'github:pr-42',
            externalId: 'pr-42',
            source: 'github',
            url: 'https://github.com/company/repo/pull/42',
            title: 'feat: Add dark mode support',
            type: 'pull_request',
            status: 'in_review',
            assignee: 'Mike Rodriguez',
            reviewers: ['Sarah Chen', 'Alex Kim'],
            createdAt: randomDate(5),
            updatedAt: randomDate(4),
            labels: ['enhancement', 'ui'],
        },
        {
            id: 'github:pr-43',
            externalId: 'pr-43',
            source: 'github',
            url: 'https://github.com/company/repo/pull/43',
            title: 'fix: Resolve memory leak in worker',
            type: 'pull_request',
            status: 'in_review',
            priority: 'high',
            assignee: 'Jordan Taylor',
            reviewers: ['Casey Brown'],
            createdAt: randomDate(3),
            updatedAt: randomDate(3),
            labels: ['bug', 'performance'],
        },
        {
            id: 'github:issue-156',
            externalId: 'issue-156',
            source: 'github',
            url: 'https://github.com/company/repo/issues/156',
            title: 'Mobile responsiveness issues on dashboard',
            type: 'bug',
            status: 'in_progress',
            priority: 'medium',
            assignee: 'Casey Brown',
            createdAt: randomDate(12),
            updatedAt: randomDate(2),
            labels: ['bug', 'mobile'],
        },
    ];

    return items;
}

export function generateSampleRisks(workItems: WorkItem[]): Risk[] {
    const risks: Risk[] = [];

    for (const item of workItems) {
        if (item.status === 'done') continue;

        const daysSinceUpdate = Math.floor(
            (Date.now() - item.updatedAt.getTime()) / (1000 * 60 * 60 * 24)
        );

        let riskCategory: RiskCategory = 'stalled_work';
        let score = 0;
        let description = '';

        // Stalled work
        if (daysSinceUpdate > 3) {
            score = Math.min(daysSinceUpdate * 8, 100);
            description = `No updates for ${daysSinceUpdate} days`;
            riskCategory = 'stalled_work';
        }

        // Blocked items
        if (item.status === 'blocked') {
            score = Math.max(score, 60);
            description = item.blockedBy?.length
                ? `Blocked by: ${item.blockedBy.join(', ')}`
                : 'Item is blocked without clear blocker';
            riskCategory = 'blocked_item';
        }

        // PR review bottleneck
        if (item.type === 'pull_request' && item.status === 'in_review' && daysSinceUpdate > 2) {
            score = Math.max(score, 45);
            description = `PR awaiting review for ${daysSinceUpdate} days`;
            riskCategory = 'review_bottleneck';
        }

        // Deadline risk
        if (item.dueDate) {
            const daysUntilDue = Math.floor(
                (item.dueDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
            );
            if (daysUntilDue < 3 && item.status !== 'done') {
                score = Math.max(score, 70);
                description = daysUntilDue < 0
                    ? `Overdue by ${Math.abs(daysUntilDue)} days`
                    : `Due in ${daysUntilDue} days with incomplete status`;
                riskCategory = 'deadline_risk';
            }
        }

        // Priority multiplier
        if (item.priority === 'critical') score = Math.min(score * 1.3, 100);
        if (item.priority === 'high') score = Math.min(score * 1.15, 100);

        if (score > 20) {
            const level: RiskLevel =
                score >= 75 ? 'critical' :
                    score >= 50 ? 'high' :
                        score >= 30 ? 'medium' : 'low';

            risks.push({
                id: `risk-${item.id}`,
                workItemId: item.id,
                workItem: item,
                level,
                category: riskCategory,
                score: Math.round(score),
                title: item.title,
                description,
                impact: getImpactDescription(level, riskCategory),
                identifiedAt: new Date(),
                lastUpdated: new Date(),
                suggestedActions: getSuggestedActions(riskCategory, item),
            });
        }
    }

    return risks.sort((a, b) => b.score - a.score);
}

function getImpactDescription(level: RiskLevel, category: RiskCategory): string {
    const impacts: Record<RiskLevel, string> = {
        critical: 'Immediate attention required - potential delivery failure',
        high: 'Significant impact on timeline if not addressed this week',
        medium: 'May cause delays if left unaddressed',
        low: 'Minor impact, worth monitoring',
    };
    return impacts[level];
}

function getSuggestedActions(category: RiskCategory, item: WorkItem): string[] {
    const actions: Record<RiskCategory, string[]> = {
        stalled_work: [
            `Reach out to ${item.assignee || 'assignee'} for status update`,
            'Check if there are hidden blockers',
            'Consider reassigning if resource is overloaded',
        ],
        blocked_item: [
            'Identify and escalate blocking issues',
            'Schedule a quick sync to resolve blockers',
            'Consider workarounds or scope reduction',
        ],
        deadline_risk: [
            'Assess remaining work and adjust scope if needed',
            'Add resources or pair programming',
            'Communicate risk to stakeholders proactively',
        ],
        review_bottleneck: [
            'Ping reviewers directly',
            'Add more reviewers if current ones are busy',
            'Consider breaking PR into smaller pieces',
        ],
        scope_creep: [
            'Review original requirements',
            'Discuss with product owner',
        ],
        resource_constraint: [
            'Review team capacity',
            'Consider temporary reassignment',
        ],
        dependency_risk: [
            'Track upstream dependencies',
            'Establish communication channel with dependent team',
        ],
    };

    return actions[category] || ['Review item and assess next steps'];
}

export function isDemoMode(): boolean {
    return process.env.DEMO_MODE === 'true' || (
        !process.env.NOTION_API_KEY &&
        !process.env.JIRA_API_TOKEN &&
        !process.env.GITHUB_TOKEN
    );
}
