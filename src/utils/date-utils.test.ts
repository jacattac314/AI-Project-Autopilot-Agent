import { describe, it, expect } from 'vitest';
import {
    daysBetween,
    daysSince,
    daysUntil,
    isWithinDays,
    formatDate,
    formatDateHuman,
    getSprintStart,
    getRelativeTime,
    parseDate,
} from './date-utils';

describe('daysBetween', () => {
    it('should return 0 for the same date', () => {
        const date = new Date('2024-01-15');
        expect(daysBetween(date, date)).toBe(0);
    });

    it('should return positive value regardless of order', () => {
        const d1 = new Date('2024-01-10');
        const d2 = new Date('2024-01-15');
        expect(daysBetween(d1, d2)).toBe(5);
        expect(daysBetween(d2, d1)).toBe(5);
    });

    it('should handle month boundaries', () => {
        const d1 = new Date('2024-01-30');
        const d2 = new Date('2024-02-02');
        expect(daysBetween(d1, d2)).toBe(3);
    });
});

describe('daysSince', () => {
    it('should return 0 for today', () => {
        expect(daysSince(new Date())).toBe(0);
    });

    it('should return positive for past dates', () => {
        const threeDaysAgo = new Date();
        threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
        expect(daysSince(threeDaysAgo)).toBe(3);
    });
});

describe('daysUntil', () => {
    it('should return 0 for today', () => {
        expect(daysUntil(new Date())).toBe(0);
    });

    it('should return positive for future dates', () => {
        const threeDaysFromNow = new Date();
        threeDaysFromNow.setDate(threeDaysFromNow.getDate() + 3);
        expect(daysUntil(threeDaysFromNow)).toBe(3);
    });

    it('should return negative for past dates', () => {
        const threeDaysAgo = new Date();
        threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);
        expect(daysUntil(threeDaysAgo)).toBe(-3);
    });
});

describe('isWithinDays', () => {
    it('should return true for recent dates', () => {
        const oneDayAgo = new Date();
        oneDayAgo.setDate(oneDayAgo.getDate() - 1);
        expect(isWithinDays(oneDayAgo, 3)).toBe(true);
    });

    it('should return false for old dates', () => {
        const tenDaysAgo = new Date();
        tenDaysAgo.setDate(tenDaysAgo.getDate() - 10);
        expect(isWithinDays(tenDaysAgo, 3)).toBe(false);
    });
});

describe('formatDate', () => {
    it('should format as YYYY-MM-DD', () => {
        const date = new Date('2024-03-15T12:00:00Z');
        expect(formatDate(date)).toBe('2024-03-15');
    });
});

describe('formatDateHuman', () => {
    it('should return N/A for null', () => {
        expect(formatDateHuman(null)).toBe('N/A');
    });

    it('should return N/A for undefined', () => {
        expect(formatDateHuman(undefined)).toBe('N/A');
    });

    it('should format a valid date', () => {
        const date = new Date('2024-03-15T12:00:00Z');
        const result = formatDateHuman(date);
        expect(result).toContain('2024');
        expect(result).toContain('Mar');
    });
});

describe('getSprintStart', () => {
    it('should return a Monday', () => {
        const start = getSprintStart();
        expect(start.getDay()).toBe(1); // Monday = 1
    });

    it('should return a date in the past or today', () => {
        const start = getSprintStart();
        expect(start.getTime()).toBeLessThanOrEqual(Date.now());
    });
});

describe('getRelativeTime', () => {
    it('should return "today" for now', () => {
        expect(getRelativeTime(new Date())).toBe('today');
    });

    it('should return "tomorrow" for tomorrow', () => {
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        expect(getRelativeTime(tomorrow)).toBe('tomorrow');
    });

    it('should return "yesterday" for yesterday', () => {
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        expect(getRelativeTime(yesterday)).toBe('yesterday');
    });

    it('should return "in X days" for future dates', () => {
        const future = new Date();
        future.setDate(future.getDate() + 5);
        expect(getRelativeTime(future)).toBe('in 5 days');
    });

    it('should return "X days ago" for past dates', () => {
        const past = new Date();
        past.setDate(past.getDate() - 5);
        expect(getRelativeTime(past)).toBe('5 days ago');
    });
});

describe('parseDate', () => {
    it('should return null for null input', () => {
        expect(parseDate(null)).toBeNull();
    });

    it('should return null for undefined input', () => {
        expect(parseDate(undefined)).toBeNull();
    });

    it('should return the same Date object for Date input', () => {
        const date = new Date('2024-01-15');
        expect(parseDate(date)).toBe(date);
    });

    it('should parse ISO date strings', () => {
        const result = parseDate('2024-01-15T00:00:00Z');
        expect(result).toBeInstanceOf(Date);
        expect(result!.getFullYear()).toBe(2024);
    });

    it('should return null for invalid strings', () => {
        expect(parseDate('not a date')).toBeNull();
    });
});
