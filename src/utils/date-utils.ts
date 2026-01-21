/**
 * Date utility functions for the autopilot agent
 */

/**
 * Calculate the number of days between two dates
 */
export function daysBetween(date1: Date, date2: Date): number {
    const oneDay = 24 * 60 * 60 * 1000;
    return Math.round(Math.abs((date1.getTime() - date2.getTime()) / oneDay));
}

/**
 * Calculate days since a given date
 */
export function daysSince(date: Date): number {
    return daysBetween(new Date(), date);
}

/**
 * Calculate days until a given date (negative if in the past)
 */
export function daysUntil(date: Date): number {
    const oneDay = 24 * 60 * 60 * 1000;
    return Math.round((date.getTime() - new Date().getTime()) / oneDay);
}

/**
 * Check if a date is within the last N days
 */
export function isWithinDays(date: Date, days: number): boolean {
    return daysSince(date) <= days;
}

/**
 * Format a date as YYYY-MM-DD
 */
export function formatDate(date: Date): string {
    return date.toISOString().split('T')[0];
}

/**
 * Format a date as a human-readable string
 */
export function formatDateHuman(date: Date | undefined | null): string {
    if (!date) return 'N/A';
    return date.toLocaleDateString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
    });
}

/**
 * Get the start of the current sprint (assuming 2-week sprints starting Monday)
 */
export function getSprintStart(sprintLengthDays: number = 14): Date {
    const now = new Date();
    const dayOfWeek = now.getDay();
    const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

    // Find the most recent Monday
    const monday = new Date(now);
    monday.setDate(now.getDate() - daysSinceMonday);
    monday.setHours(0, 0, 0, 0);

    // Calculate which sprint week we're in
    const weekNumber = Math.floor(daysSinceMonday / 7) % (sprintLengthDays / 7);
    monday.setDate(monday.getDate() - (weekNumber * 7));

    return monday;
}

/**
 * Get a relative time description (e.g., "3 days ago", "in 2 days")
 */
export function getRelativeTime(date: Date): string {
    const days = daysUntil(date);

    if (days === 0) return 'today';
    if (days === 1) return 'tomorrow';
    if (days === -1) return 'yesterday';
    if (days > 1) return `in ${days} days`;
    return `${Math.abs(days)} days ago`;
}

/**
 * Parse various date formats into a Date object
 */
export function parseDate(input: string | Date | null | undefined): Date | null {
    if (!input) return null;
    if (input instanceof Date) return input;

    const parsed = new Date(input);
    return isNaN(parsed.getTime()) ? null : parsed;
}
