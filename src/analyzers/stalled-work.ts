/**
 * Stalled work detection analyzer
 * Identifies work items that have not seen activity within the configured threshold
 */

import { WorkItem } from '../models/work-item';
import { Risk, RiskCategory, calculateRiskScore, getRiskLevel } from '../models/risk';
import { daysSince, daysUntil, formatDateHuman } from '../utils/date-utils';
import { logger, logWorkItem } from '../utils/logger';

export interface StalledWorkConfig {
    stalledThresholdDays: number;
    prReviewStaleDays: number;
}

export interface StalledItem {
    workItem: WorkItem;
    daysSinceActivity: number;
    reason: string;
    category: RiskCategory;
}

export class StalledWorkAnalyzer {
    private config: StalledWorkConfig;

    constructor(config: StalledWorkConfig) {
        this.config = config;
    }

    /**
     * Analyze work items and identify stalled ones
     */
    analyze(workItems: WorkItem[]): StalledItem[] {
        logger.info(`Analyzing ${workItems.length} work items for staleness...`);

        const stalledItems: StalledItem[] = [];

        for (const item of workItems) {
            // Skip completed items
            if (item.status === 'done') continue;

            const stalledItem = this.checkIfStalled(item);
            if (stalledItem) {
                stalledItems.push(stalledItem);
                logWorkItem('Stalled', item);
            }
        }

        logger.info(`Found ${stalledItems.length} stalled work items`);
        return stalledItems;
    }

    /**
     * Check if a single work item is stalled
     */
    private checkIfStalled(item: WorkItem): StalledItem | null {
        const daysInactive = daysSince(item.updatedAt);

        // Check for in-progress items that are stalled
        if (item.status === 'in_progress' && daysInactive >= this.config.stalledThresholdDays) {
            return {
                workItem: item,
                daysSinceActivity: daysInactive,
                reason: `In progress but no activity for ${daysInactive} days`,
                category: 'stalled_work',
            };
        }

        // Check for blocked items without recent updates
        if (item.status === 'blocked' && daysInactive >= this.config.stalledThresholdDays) {
            return {
                workItem: item,
                daysSinceActivity: daysInactive,
                reason: `Blocked for ${daysInactive} days without resolution`,
                category: 'blocked_item',
            };
        }

        // Check for PRs awaiting review
        if (item.type === 'pull_request' && item.status === 'in_review') {
            if (daysInactive >= this.config.prReviewStaleDays) {
                return {
                    workItem: item,
                    daysSinceActivity: daysInactive,
                    reason: `PR awaiting review for ${daysInactive} days`,
                    category: 'review_bottleneck',
                };
            }
        }

        // Check for items with approaching/passed due dates
        if (item.dueDate) {
            const daysUntilDue = daysUntil(item.dueDate);

            if (daysUntilDue < 0 && item.status !== 'done') {
                return {
                    workItem: item,
                    daysSinceActivity: daysInactive,
                    reason: `Overdue by ${Math.abs(daysUntilDue)} days (was due ${formatDateHuman(item.dueDate)})`,
                    category: 'deadline_risk',
                };
            }

            // Warning for items due soon but stalled
            if (daysUntilDue <= 3 && daysInactive >= 2) {
                return {
                    workItem: item,
                    daysSinceActivity: daysInactive,
                    reason: `Due in ${daysUntilDue} days but inactive for ${daysInactive} days`,
                    category: 'deadline_risk',
                };
            }
        }

        return null;
    }

    /**
     * Convert stalled items to Risk objects
     */
    toRisks(stalledItems: StalledItem[]): Risk[] {
        return stalledItems.map(item => this.stalledItemToRisk(item));
    }

    /**
     * Convert a single stalled item to a Risk
     */
    private stalledItemToRisk(stalled: StalledItem): Risk {
        const { workItem } = stalled;

        const daysUntilDue = workItem.dueDate ? daysUntil(workItem.dueDate) : Infinity;

        const score = calculateRiskScore({
            daysStalled: stalled.daysSinceActivity,
            daysUntilDeadline: daysUntilDue,
            blockerCount: workItem.blockedBy?.length || 0,
            priority: workItem.priority || 'medium',
        });

        const level = getRiskLevel(score);

        return {
            id: `risk-${workItem.id}`,
            workItemId: workItem.id,
            workItem,
            level,
            category: stalled.category,
            score,
            title: `${workItem.title}`,
            description: stalled.reason,
            impact: this.assessImpact(workItem, stalled),
            identifiedAt: new Date(),
            lastUpdated: new Date(),
            suggestedActions: this.suggestActions(stalled),
        };
    }

    /**
     * Assess the potential impact of this stalled work
     */
    private assessImpact(item: WorkItem, stalled: StalledItem): string {
        const impacts: string[] = [];

        if (item.priority === 'critical') {
            impacts.push('Critical priority item - may block other work');
        }

        if (item.blocks && item.blocks.length > 0) {
            impacts.push(`Blocking ${item.blocks.length} other item(s)`);
        }

        if (item.dueDate && daysUntil(item.dueDate) < 0) {
            impacts.push('Already past due date');
        }

        if (stalled.category === 'review_bottleneck') {
            impacts.push('PR delays can compound across dependent work');
        }

        return impacts.length > 0 ? impacts.join('. ') : 'May delay project timeline if not addressed';
    }

    /**
     * Suggest actions to resolve the stalled state
     */
    private suggestActions(stalled: StalledItem): string[] {
        const actions: string[] = [];
        const { workItem, category } = stalled;

        switch (category) {
            case 'stalled_work':
                if (workItem.assignee) {
                    actions.push(`Follow up with ${workItem.assignee} on blocker status`);
                } else {
                    actions.push('Assign an owner to this work item');
                }
                actions.push('Check if scope needs to be reduced');
                actions.push('Consider breaking into smaller tasks');
                break;

            case 'blocked_item':
                if (workItem.blockedBy?.length) {
                    actions.push(`Prioritize unblocking: ${workItem.blockedBy.join(', ')}`);
                }
                actions.push('Escalate to remove blockers');
                actions.push('Consider alternative approaches');
                break;

            case 'review_bottleneck':
                if (workItem.reviewers?.length) {
                    actions.push(`Ping reviewers: ${workItem.reviewers.join(', ')}`);
                } else {
                    actions.push('Request reviewers to be assigned');
                }
                actions.push('Consider breaking PR into smaller changes');
                break;

            case 'deadline_risk':
                actions.push('Prioritize this work immediately');
                actions.push('Communicate risk to stakeholders');
                if (daysUntil(workItem.dueDate!) < 0) {
                    actions.push('Negotiate new deadline if needed');
                }
                break;

            default:
                actions.push('Review and update status');
                actions.push('Follow up with assignee');
        }

        return actions;
    }
}
