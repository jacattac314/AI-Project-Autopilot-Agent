import { describe, it, expect } from 'vitest';
import { calculateRiskScore, getRiskLevel, getCategoryLabel, RiskScoreFactors } from './risk';
import { RISK_THRESHOLDS } from '../config/constants';

describe('getRiskLevel', () => {
    it('should return "critical" for scores >= 75', () => {
        expect(getRiskLevel(75)).toBe('critical');
        expect(getRiskLevel(100)).toBe('critical');
    });

    it('should return "high" for scores >= 50 and < 75', () => {
        expect(getRiskLevel(50)).toBe('high');
        expect(getRiskLevel(74)).toBe('high');
    });

    it('should return "medium" for scores >= 25 and < 50', () => {
        expect(getRiskLevel(25)).toBe('medium');
        expect(getRiskLevel(49)).toBe('medium');
    });

    it('should return "low" for scores < 25', () => {
        expect(getRiskLevel(0)).toBe('low');
        expect(getRiskLevel(24)).toBe('low');
    });

    it('should use RISK_THRESHOLDS constants', () => {
        expect(getRiskLevel(RISK_THRESHOLDS.CRITICAL)).toBe('critical');
        expect(getRiskLevel(RISK_THRESHOLDS.HIGH)).toBe('high');
        expect(getRiskLevel(RISK_THRESHOLDS.MEDIUM)).toBe('medium');
        expect(getRiskLevel(RISK_THRESHOLDS.MEDIUM - 1)).toBe('low');
    });
});

describe('calculateRiskScore', () => {
    it('should return 0 for an item with no risk factors', () => {
        const factors: RiskScoreFactors = {
            daysStalled: 0,
            daysUntilDeadline: 30,
            blockerCount: 0,
            priority: 'medium',
        };
        expect(calculateRiskScore(factors)).toBe(0);
    });

    it('should increase score for days stalled', () => {
        const base: RiskScoreFactors = {
            daysStalled: 0,
            daysUntilDeadline: 30,
            blockerCount: 0,
            priority: 'medium',
        };
        const stalled: RiskScoreFactors = { ...base, daysStalled: 5 };
        expect(calculateRiskScore(stalled)).toBeGreaterThan(calculateRiskScore(base));
    });

    it('should increase score for overdue items', () => {
        const base: RiskScoreFactors = {
            daysStalled: 0,
            daysUntilDeadline: 30,
            blockerCount: 0,
            priority: 'medium',
        };
        const overdue: RiskScoreFactors = { ...base, daysUntilDeadline: -5 };
        expect(calculateRiskScore(overdue)).toBeGreaterThan(calculateRiskScore(base));
    });

    it('should increase score for blockers', () => {
        const base: RiskScoreFactors = {
            daysStalled: 0,
            daysUntilDeadline: 30,
            blockerCount: 0,
            priority: 'medium',
        };
        const blocked: RiskScoreFactors = { ...base, blockerCount: 2 };
        expect(calculateRiskScore(blocked)).toBeGreaterThan(calculateRiskScore(base));
    });

    it('should apply higher multiplier for critical priority', () => {
        const base: RiskScoreFactors = {
            daysStalled: 5,
            daysUntilDeadline: 2,
            blockerCount: 1,
            priority: 'medium',
        };
        const critical: RiskScoreFactors = { ...base, priority: 'critical' };
        expect(calculateRiskScore(critical)).toBeGreaterThan(calculateRiskScore(base));
    });

    it('should apply lower multiplier for low priority', () => {
        const base: RiskScoreFactors = {
            daysStalled: 5,
            daysUntilDeadline: 2,
            blockerCount: 1,
            priority: 'medium',
        };
        const low: RiskScoreFactors = { ...base, priority: 'low' };
        expect(calculateRiskScore(low)).toBeLessThan(calculateRiskScore(base));
    });

    it('should never exceed 100', () => {
        const worstCase: RiskScoreFactors = {
            daysStalled: 100,
            daysUntilDeadline: -100,
            blockerCount: 10,
            priority: 'critical',
        };
        expect(calculateRiskScore(worstCase)).toBeLessThanOrEqual(100);
    });
});

describe('getCategoryLabel', () => {
    it('should return human-readable labels', () => {
        expect(getCategoryLabel('stalled_work')).toBe('Stalled Work');
        expect(getCategoryLabel('deadline_risk')).toBe('Deadline at Risk');
        expect(getCategoryLabel('blocked_item')).toBe('Blocked Item');
        expect(getCategoryLabel('review_bottleneck')).toBe('Review Bottleneck');
        expect(getCategoryLabel('scope_creep')).toBe('Scope Creep');
        expect(getCategoryLabel('resource_constraint')).toBe('Resource Constraint');
        expect(getCategoryLabel('dependency_risk')).toBe('Dependency Risk');
    });
});
