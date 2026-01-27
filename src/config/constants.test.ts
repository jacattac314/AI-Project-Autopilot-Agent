import { describe, it, expect } from 'vitest';
import {
    RISK_THRESHOLDS,
    RISK_SCORING,
    DEFAULT_RISK_WEIGHTS,
    PRIORITY_MULTIPLIERS,
    MONITORING_DEFAULTS,
    SPRINT_DEFAULTS,
    PAGINATION,
    RATE_LIMITS,
    FOLLOW_UP_MIN_SCORE,
    ESCALATION_SCORE_DELTA,
    UPDATE_SCORE_DELTA,
    DEADLINE_THRESHOLDS,
} from './constants';

describe('RISK_THRESHOLDS', () => {
    it('should have ordered thresholds: MEDIUM < HIGH < CRITICAL', () => {
        expect(RISK_THRESHOLDS.MEDIUM).toBeLessThan(RISK_THRESHOLDS.HIGH);
        expect(RISK_THRESHOLDS.HIGH).toBeLessThan(RISK_THRESHOLDS.CRITICAL);
    });

    it('should have expected values', () => {
        expect(RISK_THRESHOLDS.CRITICAL).toBe(75);
        expect(RISK_THRESHOLDS.HIGH).toBe(50);
        expect(RISK_THRESHOLDS.MEDIUM).toBe(25);
    });
});

describe('DEADLINE_THRESHOLDS', () => {
    it('should have ordered thresholds', () => {
        expect(DEADLINE_THRESHOLDS.OVERDUE).toBeLessThanOrEqual(DEADLINE_THRESHOLDS.URGENT);
        expect(DEADLINE_THRESHOLDS.URGENT).toBeLessThan(DEADLINE_THRESHOLDS.APPROACHING);
        expect(DEADLINE_THRESHOLDS.APPROACHING).toBeLessThan(DEADLINE_THRESHOLDS.UPCOMING);
    });
});

describe('PRIORITY_MULTIPLIERS', () => {
    it('should have critical > high > medium > low', () => {
        expect(PRIORITY_MULTIPLIERS['critical']).toBeGreaterThan(PRIORITY_MULTIPLIERS['high']);
        expect(PRIORITY_MULTIPLIERS['high']).toBeGreaterThan(PRIORITY_MULTIPLIERS['medium']);
        expect(PRIORITY_MULTIPLIERS['medium']).toBeGreaterThan(PRIORITY_MULTIPLIERS['low']);
    });
});

describe('MONITORING_DEFAULTS', () => {
    it('should have positive threshold values', () => {
        expect(MONITORING_DEFAULTS.STALLED_THRESHOLD_DAYS).toBeGreaterThan(0);
        expect(MONITORING_DEFAULTS.PR_REVIEW_STALE_DAYS).toBeGreaterThan(0);
        expect(MONITORING_DEFAULTS.DEADLINE_WARNING_DAYS).toBeGreaterThan(0);
    });
});

describe('score deltas', () => {
    it('escalation delta should be greater than update delta', () => {
        expect(ESCALATION_SCORE_DELTA).toBeGreaterThan(UPDATE_SCORE_DELTA);
    });

    it('follow-up min score should be positive', () => {
        expect(FOLLOW_UP_MIN_SCORE).toBeGreaterThan(0);
    });
});
