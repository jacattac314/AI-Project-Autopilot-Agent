/**
 * Application-wide constants
 * Centralizes magic numbers and configurable thresholds
 */

/** Risk score thresholds for level classification */
export const RISK_THRESHOLDS = {
    CRITICAL: 75,
    HIGH: 50,
    MEDIUM: 25,
} as const;

/** Risk scoring factor limits */
export const RISK_SCORING = {
    /** Maximum points from days stalled */
    MAX_STALLED_POINTS: 30,
    /** Points per day stalled */
    POINTS_PER_STALLED_DAY: 5,
    /** Maximum points from deadline proximity */
    MAX_DEADLINE_POINTS: 40,
    /** Maximum points from blockers */
    MAX_BLOCKER_POINTS: 20,
    /** Points per blocker */
    POINTS_PER_BLOCKER: 10,
} as const;

/** Default risk scoring weights */
export const DEFAULT_RISK_WEIGHTS = {
    deadline: 1.5,
    blockers: 1.3,
    inactivity: 1.0,
    priority: 1.2,
} as const;

/** Priority multipliers for risk scoring */
export const PRIORITY_MULTIPLIERS: Record<string, number> = {
    critical: 1.5,
    high: 1.2,
    medium: 1.0,
    low: 0.8,
} as const;

/** Default monitoring thresholds */
export const MONITORING_DEFAULTS = {
    /** Days without activity before a work item is considered stalled */
    STALLED_THRESHOLD_DAYS: 3,
    /** Days without activity before a PR review is considered stale */
    PR_REVIEW_STALE_DAYS: 2,
    /** Days until due date that triggers deadline risk warning */
    DEADLINE_WARNING_DAYS: 3,
    /** Days inactive required alongside deadline warning */
    DEADLINE_INACTIVE_DAYS: 2,
} as const;

/** Sprint configuration defaults */
export const SPRINT_DEFAULTS = {
    /** Default sprint length in days */
    LENGTH_DAYS: 14,
} as const;

/** API pagination defaults */
export const PAGINATION = {
    /** Default page size for API requests */
    PAGE_SIZE: 100,
} as const;

/** Rate limiting defaults */
export const RATE_LIMITS = {
    /** Delay in ms between write-back operations */
    WRITE_BACK_DELAY_MS: 500,
} as const;

/** Minimum risk score for follow-up generation */
export const FOLLOW_UP_MIN_SCORE = 20;

/** Risk score escalation threshold (score increase that triggers escalation) */
export const ESCALATION_SCORE_DELTA = 15;

/** Risk score update threshold (score change significant enough to note) */
export const UPDATE_SCORE_DELTA = 5;

/** Deadline thresholds for risk scoring (days until due) */
export const DEADLINE_THRESHOLDS = {
    OVERDUE: 0,
    URGENT: 3,
    APPROACHING: 7,
    UPCOMING: 14,
} as const;

/** Inactivity scoring constants for RiskScorer */
export const INACTIVITY_SCORING = {
    POINTS_PER_DAY: 3,
    MAX_POINTS: 25,
} as const;
