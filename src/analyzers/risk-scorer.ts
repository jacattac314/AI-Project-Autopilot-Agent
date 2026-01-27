/**
 * Risk scoring and aggregation analyzer
 * Calculates delivery risk scores and aggregates risks across work items
 */

import { WorkItem } from '../models/work-item';
import { Risk, RiskLevel, RiskCategory, getRiskLevel, getCategoryLabel } from '../models/risk';
import { daysUntil, daysSince } from '../utils/date-utils';
import { logger, logRisk } from '../utils/logger';
import {
    DEFAULT_RISK_WEIGHTS,
    MONITORING_DEFAULTS,
    RISK_THRESHOLDS,
    DEADLINE_THRESHOLDS,
    INACTIVITY_SCORING,
    RISK_SCORING,
} from '../config/constants';

export interface RiskScorerConfig {
    stalledThresholdDays: number;
    weightDeadline: number;
    weightBlockers: number;
    weightInactivity: number;
    weightPriority: number;
}

export interface RiskSummary {
    totalRisks: number;
    byLevel: Record<RiskLevel, number>;
    byCategory: Record<RiskCategory, number>;
    topRisks: Risk[];
    averageScore: number;
}

export class RiskScorer {
    private config: RiskScorerConfig;

    constructor(config?: Partial<RiskScorerConfig>) {
        this.config = {
            stalledThresholdDays: config?.stalledThresholdDays || MONITORING_DEFAULTS.STALLED_THRESHOLD_DAYS,
            weightDeadline: config?.weightDeadline || DEFAULT_RISK_WEIGHTS.deadline,
            weightBlockers: config?.weightBlockers || DEFAULT_RISK_WEIGHTS.blockers,
            weightInactivity: config?.weightInactivity || DEFAULT_RISK_WEIGHTS.inactivity,
            weightPriority: config?.weightPriority || DEFAULT_RISK_WEIGHTS.priority,
        };
    }

    /**
     * Score all work items and generate risks
     */
    scoreAll(workItems: WorkItem[]): Risk[] {
        logger.info(`Scoring ${workItems.length} work items for delivery risk...`);

        const risks: Risk[] = [];

        for (const item of workItems) {
            if (item.status === 'done') continue;

            const risk = this.scoreWorkItem(item);
            if (risk.score > 0) {
                risks.push(risk);

                if (risk.level === 'critical' || risk.level === 'high') {
                    logRisk(risk.level, `${item.title} (score: ${risk.score})`);
                }
            }
        }

        risks.sort((a, b) => b.score - a.score);

        logger.info(`Identified ${risks.length} work items with delivery risk`);
        return risks;
    }

    /**
     * Score a single work item
     */
    scoreWorkItem(item: WorkItem): Risk {
        const daysInactive = daysSince(item.updatedAt);
        const daysUntilDue = item.dueDate ? daysUntil(item.dueDate) : Infinity;
        const blockerCount = (item.blockedBy?.length || 0) + (item.status === 'blocked' ? 1 : 0);

        let score = 0;

        // Inactivity score
        if (daysInactive > this.config.stalledThresholdDays) {
            score += Math.min(daysInactive * INACTIVITY_SCORING.POINTS_PER_DAY, INACTIVITY_SCORING.MAX_POINTS) * this.config.weightInactivity;
        }

        // Deadline score
        if (daysUntilDue !== Infinity) {
            if (daysUntilDue < DEADLINE_THRESHOLDS.OVERDUE) {
                score += RISK_SCORING.MAX_DEADLINE_POINTS * this.config.weightDeadline;
            } else if (daysUntilDue < DEADLINE_THRESHOLDS.URGENT) {
                score += 30 * this.config.weightDeadline;
            } else if (daysUntilDue < DEADLINE_THRESHOLDS.APPROACHING) {
                score += 20 * this.config.weightDeadline;
            } else if (daysUntilDue < DEADLINE_THRESHOLDS.UPCOMING) {
                score += 10 * this.config.weightDeadline;
            }
        }

        // Blocker score
        score += Math.min(blockerCount * RISK_SCORING.POINTS_PER_BLOCKER, RISK_SCORING.MAX_BLOCKER_POINTS) * this.config.weightBlockers;

        // Priority multiplier
        const priorityMultipliers: Record<string, number> = {
            critical: 1.5,
            high: 1.2,
            medium: 1.0,
            low: 0.7,
        };
        const priorityMultiplier = priorityMultipliers[item.priority || 'medium'] || 1.0;
        score *= priorityMultiplier * this.config.weightPriority;

        score = Math.min(Math.round(score), 100);

        const category = this.determineCategory(item, daysInactive, daysUntilDue, blockerCount);

        return {
            id: `risk-${item.id}`,
            workItemId: item.id,
            workItem: item,
            level: getRiskLevel(score),
            category,
            score,
            title: item.title,
            description: this.buildDescription(item, daysInactive, daysUntilDue),
            impact: this.assessImpact(item, score),
            identifiedAt: new Date(),
            lastUpdated: new Date(),
            suggestedActions: this.suggestMitigations(item, category, score),
        };
    }

    private determineCategory(
        item: WorkItem,
        daysInactive: number,
        daysUntilDue: number,
        blockerCount: number
    ): RiskCategory {
        if (daysUntilDue < DEADLINE_THRESHOLDS.OVERDUE) return 'deadline_risk';
        if (blockerCount > 0 || item.status === 'blocked') return 'blocked_item';
        if (item.type === 'pull_request' && item.status === 'in_review') return 'review_bottleneck';
        if (daysInactive > this.config.stalledThresholdDays) return 'stalled_work';
        if (daysUntilDue < DEADLINE_THRESHOLDS.APPROACHING && item.status === 'todo') return 'deadline_risk';

        return 'stalled_work';
    }

    private buildDescription(item: WorkItem, daysInactive: number, daysUntilDue: number): string {
        const parts: string[] = [];

        parts.push(`Status: ${item.status}`);

        if (daysInactive > 0) {
            parts.push(`Last activity: ${daysInactive} days ago`);
        }

        if (daysUntilDue !== Infinity) {
            if (daysUntilDue < 0) {
                parts.push(`OVERDUE by ${Math.abs(daysUntilDue)} days`);
            } else if (daysUntilDue <= DEADLINE_THRESHOLDS.APPROACHING) {
                parts.push(`Due in ${daysUntilDue} days`);
            }
        }

        if (item.blockedBy?.length) {
            parts.push(`Blocked by: ${item.blockedBy.join(', ')}`);
        }

        if (item.assignee) {
            parts.push(`Assignee: ${item.assignee}`);
        } else {
            parts.push('No assignee');
        }

        return parts.join(' | ');
    }

    private assessImpact(item: WorkItem, score: number): string {
        if (score >= RISK_THRESHOLDS.CRITICAL) {
            return 'CRITICAL: Immediate attention required. High likelihood of delivery delay or failure.';
        }
        if (score >= RISK_THRESHOLDS.HIGH) {
            return 'HIGH: Significant risk to timeline. Should be prioritized this sprint.';
        }
        if (score >= RISK_THRESHOLDS.MEDIUM) {
            return 'MEDIUM: Potential delay if not addressed. Monitor closely.';
        }
        return 'LOW: Minor risk, but should be tracked.';
    }

    private suggestMitigations(item: WorkItem, category: RiskCategory, score: number): string[] {
        const actions: string[] = [];

        if (score >= RISK_THRESHOLDS.HIGH) {
            actions.push('Escalate to team lead or PM');
        }

        switch (category) {
            case 'deadline_risk':
                actions.push('Prioritize immediately');
                actions.push('Communicate timeline risk to stakeholders');
                actions.push('Consider scope reduction');
                break;

            case 'blocked_item':
                actions.push('Identify and remove blockers');
                actions.push('Escalate blocking issues');
                actions.push('Find alternative approaches');
                break;

            case 'review_bottleneck':
                actions.push('Request additional reviewers');
                actions.push('Break down large PRs');
                actions.push('Schedule sync review session');
                break;

            case 'stalled_work':
                actions.push('Check in with assignee');
                actions.push('Verify scope clarity');
                actions.push('Offer support or pair programming');
                break;

            default:
                actions.push('Review and update status');
        }

        if (!item.assignee) {
            actions.unshift('Assign an owner');
        }

        return actions;
    }

    /**
     * Generate an aggregated risk summary
     */
    summarize(risks: Risk[]): RiskSummary {
        const byLevel: Record<RiskLevel, number> = { low: 0, medium: 0, high: 0, critical: 0 };
        const byCategory: Partial<Record<RiskCategory, number>> = {};

        for (const risk of risks) {
            byLevel[risk.level]++;
            byCategory[risk.category] = (byCategory[risk.category] || 0) + 1;
        }

        const totalScore = risks.reduce((sum, r) => sum + r.score, 0);

        return {
            totalRisks: risks.length,
            byLevel,
            byCategory: byCategory as Record<RiskCategory, number>,
            topRisks: risks.slice(0, 10),
            averageScore: risks.length > 0 ? Math.round(totalScore / risks.length) : 0,
        };
    }
}
