import { describe, it, expect, beforeEach } from 'vitest';
import { MetricsCollector } from './metrics';

describe('MetricsCollector', () => {
    let collector: MetricsCollector;

    beforeEach(() => {
        collector = new MetricsCollector();
    });

    describe('record', () => {
        it('should store a metric entry', () => {
            collector.record('api_calls', 1, { source: 'github' });
            const entries = collector.getEntries();
            expect(entries).toHaveLength(1);
            expect(entries[0].name).toBe('api_calls');
            expect(entries[0].value).toBe(1);
            expect(entries[0].tags?.source).toBe('github');
        });
    });

    describe('increment', () => {
        it('should record a value of 1', () => {
            collector.increment('requests');
            const entries = collector.getEntries();
            expect(entries).toHaveLength(1);
            expect(entries[0].value).toBe(1);
        });
    });

    describe('timer', () => {
        it('should record duration in ms', async () => {
            collector.startTimer('fetch');
            // Simulate a small delay
            await new Promise(resolve => setTimeout(resolve, 10));
            const duration = collector.stopTimer('fetch', { source: 'jira' });
            expect(duration).toBeGreaterThanOrEqual(5);

            const entries = collector.getEntries();
            expect(entries).toHaveLength(1);
            expect(entries[0].name).toBe('fetch_duration_ms');
        });

        it('should return 0 if timer was not started', () => {
            const duration = collector.stopTimer('nonexistent');
            expect(duration).toBe(0);
        });
    });

    describe('getSummary', () => {
        it('should aggregate metrics by name', () => {
            collector.record('items', 10);
            collector.record('items', 20);
            collector.record('items', 30);

            const summary = collector.getSummary();
            expect(summary['items'].count).toBe(3);
            expect(summary['items'].total).toBe(60);
            expect(summary['items'].avg).toBe(20);
        });

        it('should return empty for no entries', () => {
            const summary = collector.getSummary();
            expect(Object.keys(summary)).toHaveLength(0);
        });
    });

    describe('reset', () => {
        it('should clear all entries and timers', () => {
            collector.record('test', 1);
            collector.startTimer('timer');
            collector.reset();

            expect(collector.getEntries()).toHaveLength(0);
            expect(collector.stopTimer('timer')).toBe(0);
        });
    });
});
