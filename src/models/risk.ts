/**
 * Risk assessment model for delivery risk tracking
 */

import {
    RISK_THRESHOLDS,
    RISK_SCORING,
    PRIORITY_MULTIPLIERS,
    DEADLINE_THRESHOLDS,
} from '../config/constants';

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
    workItem: import('./work-item').WorkItem;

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

    // Days stalled (0-MAX_STALLED_POINTS points)
    if (factors.daysStalled > 0) {
        score += Math.min(factors.daysStalled * RISK_SCORING.POINTS_PER_STALLED_DAY, RISK_SCORING.MAX_STALLED_POINTS);
    }

    // Days until deadline (0-MAX_DEADLINE_POINTS points)
    if (factors.daysUntilDeadline !== undefined) {
        if (factors.daysUntilDeadline < DEADLINE_THRESHOLDS.OVERDUE) {
            score += RISK_SCORING.MAX_DEADLINE_POINTS; // Overdue
        } else if (factors.daysUntilDeadline < DEADLINE_THRESHOLDS.URGENT) {
            score += 30;
        } else if (factors.daysUntilDeadline < DEADLINE_THRESHOLDS.APPROACHING) {
            score += 20;
        } else if (factors.daysUntilDeadline < DEADLINE_THRESHOLDS.UPCOMING) {
            score += 10;
        }
    }

    // Blockers (0-MAX_BLOCKER_POINTS points)
    score += Math.min(factors.blockerCount * RISK_SCORING.POINTS_PER_BLOCKER, RISK_SCORING.MAX_BLOCKER_POINTS);

    // Priority multiplier
    score *= PRIORITY_MULTIPLIERS[factors.priority] || 1.0;

    return Math.min(Math.round(score), 100);
}

/**
 * Determine risk level from score
 */
export function getRiskLevel(score: number): RiskLevel {
    if (score >= RISK_THRESHOLDS.CRITICAL) return 'critical';
    if (score >= RISK_THRESHOLDS.HIGH) return 'high';
    if (score >= RISK_THRESHOLDS.MEDIUM) return 'medium';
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
