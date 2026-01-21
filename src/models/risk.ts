/**
 * Risk assessment model for delivery risk tracking
 */

import { WorkItem } from './work-item';

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';
export type RiskCategory =
    | 'stalled_work'
    | 'deadline_risk'
    | 'blocked_item'
    | 'review_bottleneck'
    | 'scope_creep'
    | 'resource_constraint'
    | 'dependency_risk';

export interface Risk {
    id: string;
    workItemId: string;
    workItem: WorkItem;

    // Risk classification
    level: RiskLevel;
    category: RiskCategory;
    score: number; // 0-100

    // Details
    title: string;
    description: string;
    impact: string;

    // Timing
    identifiedAt: Date;
    lastUpdated: Date;
    resolvedAt?: Date;

    // Mitigation
    suggestedActions: string[];
    mitigationStatus?: 'pending' | 'in_progress' | 'resolved';

    // Trends
    previousScore?: number;
    scoreChange?: number;
}

export interface RiskScoreFactors {
    daysStalled: number;
    daysUntilDeadline: number;
    blockerCount: number;
    priority: string;
    assigneeWorkload?: number;
    dependencyHealth?: number;
}

/**
 * Calculate a risk score based on various factors
 */
export function calculateRiskScore(factors: RiskScoreFactors): number {
    let score = 0;

    // Days stalled (0-30 points)
    if (factors.daysStalled > 0) {
        score += Math.min(factors.daysStalled * 5, 30);
    }

    // Days until deadline (0-40 points)
    if (factors.daysUntilDeadline !== undefined) {
        if (factors.daysUntilDeadline < 0) {
            score += 40; // Overdue
        } else if (factors.daysUntilDeadline < 3) {
            score += 30;
        } else if (factors.daysUntilDeadline < 7) {
            score += 20;
        } else if (factors.daysUntilDeadline < 14) {
            score += 10;
        }
    }

    // Blockers (0-20 points)
    score += Math.min(factors.blockerCount * 10, 20);

    // Priority multiplier
    const priorityMultiplier: Record<string, number> = {
        critical: 1.5,
        high: 1.2,
        medium: 1.0,
        low: 0.8,
    };
    score *= priorityMultiplier[factors.priority] || 1.0;

    return Math.min(Math.round(score), 100);
}

/**
 * Determine risk level from score
 */
export function getRiskLevel(score: number): RiskLevel {
    if (score >= 75) return 'critical';
    if (score >= 50) return 'high';
    if (score >= 25) return 'medium';
    return 'low';
}

/**
 * Get human-readable category name
 */
export function getCategoryLabel(category: RiskCategory): string {
    const labels: Record<RiskCategory, string> = {
        stalled_work: 'Stalled Work',
        deadline_risk: 'Deadline at Risk',
        blocked_item: 'Blocked Item',
        review_bottleneck: 'Review Bottleneck',
        scope_creep: 'Scope Creep',
        resource_constraint: 'Resource Constraint',
        dependency_risk: 'Dependency Risk',
    };
    return labels[category];
}
