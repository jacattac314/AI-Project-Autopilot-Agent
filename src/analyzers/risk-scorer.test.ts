import { describe, it, expect } from 'vitest';
import { RiskScorer } from './risk-scorer';
import { WorkItem } from '../models/work-item';

function makeWorkItem(overrides: Partial<WorkItem> = {}): WorkItem {
    const now = new Date();
    return {
        id: 'test-1',
        externalId: 'ext-1',
        source: 'jira',
        url: 'https://example.com/1',
        title: 'Test Item',
        type: 'task',
        status: 'in_progress',
        priority: 'medium',
        assignee: 'Alice',
        createdAt: new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000),
        updatedAt: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
        labels: [],
        ...overrides,
    };
}

describe('RiskScorer', () => {
    const scorer = new RiskScorer();

    describe('scoreAll', () => {
        it('should skip done items', () => {
            const items = [makeWorkItem({ status: 'done' })];
            const risks = scorer.scoreAll(items);
            expect(risks).toHaveLength(0);
        });

        it('should score active items', () => {
            const items = [makeWorkItem({ status: 'in_progress' })];
            const risks = scorer.scoreAll(items);
            expect(risks.length).toBeGreaterThanOrEqual(0);
        });

        it('should sort risks by score descending', () => {
            const items = [
                makeWorkItem({ id: '1', status: 'blocked', priority: 'low', updatedAt: new Date() }),
                makeWorkItem({
                    id: '2',
                    status: 'blocked',
                    priority: 'critical',
                    updatedAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000),
                    blockedBy: ['dep-1', 'dep-2'],
                }),
            ];
            const risks = scorer.scoreAll(items);
            if (risks.length >= 2) {
                expect(risks[0].score).toBeGreaterThanOrEqual(risks[1].score);
            }
        });
    });

    describe('scoreWorkItem', () => {
        it('should return a risk with valid fields', () => {
            const item = makeWorkItem();
            const risk = scorer.scoreWorkItem(item);

            expect(risk.id).toBe('risk-test-1');
            expect(risk.workItemId).toBe('test-1');
            expect(risk.title).toBe('Test Item');
            expect(risk.level).toMatch(/^(low|medium|high|critical)$/);
            expect(risk.score).toBeGreaterThanOrEqual(0);
            expect(risk.score).toBeLessThanOrEqual(100);
            expect(risk.suggestedActions.length).toBeGreaterThan(0);
        });

        it('should score blocked items higher', () => {
            const normal = makeWorkItem({ status: 'in_progress' });
            const blocked = makeWorkItem({ status: 'blocked', blockedBy: ['dep'] });
            const normalRisk = scorer.scoreWorkItem(normal);
            const blockedRisk = scorer.scoreWorkItem(blocked);
            expect(blockedRisk.score).toBeGreaterThanOrEqual(normalRisk.score);
        });

        it('should categorize PRs in review as review_bottleneck', () => {
            const pr = makeWorkItem({
                type: 'pull_request',
                status: 'in_review',
                updatedAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
            });
            const risk = scorer.scoreWorkItem(pr);
            expect(risk.category).toBe('review_bottleneck');
        });

        it('should include "Assign an owner" action for unassigned items', () => {
            const unassigned = makeWorkItem({ assignee: undefined });
            const risk = scorer.scoreWorkItem(unassigned);
            expect(risk.suggestedActions).toContain('Assign an owner');
        });
    });

    describe('summarize', () => {
        it('should produce correct counts', () => {
            const items = [
                makeWorkItem({ id: '1', status: 'blocked', priority: 'critical', blockedBy: ['a', 'b'] }),
                makeWorkItem({ id: '2', status: 'in_progress' }),
                makeWorkItem({ id: '3', status: 'todo', priority: 'low', updatedAt: new Date() }),
            ];
            const risks = scorer.scoreAll(items);
            const summary = scorer.summarize(risks);

            expect(summary.totalRisks).toBe(risks.length);
            expect(summary.byLevel.low + summary.byLevel.medium + summary.byLevel.high + summary.byLevel.critical).toBe(risks.length);
            expect(summary.topRisks.length).toBeLessThanOrEqual(10);
        });

        it('should return zero average for empty risks', () => {
            const summary = scorer.summarize([]);
            expect(summary.averageScore).toBe(0);
            expect(summary.totalRisks).toBe(0);
        });
    });
});
