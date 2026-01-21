/**
 * Sprint summary generator
 * Creates comprehensive sprint retrospective summaries
 */

import { WorkItem } from '../models/work-item';
import { Risk } from '../models/risk';
import {
    SprintSummaryArtifact,
    SprintMetrics,
    generateArtifactId,
    generateArtifactFilename
} from '../models/artifact';
import { formatDateHuman, getSprintStart, daysBetween } from '../utils/date-utils';
import { logger, logArtifact } from '../utils/logger';
import fs from 'fs';
import path from 'path';

export interface SprintSummaryGeneratorConfig {
    outputDir: string;
    sprintLengthDays: number;
}

interface SprintData {
    name: string;
    startDate: Date;
    endDate: Date;
    allItems: WorkItem[];
    completedItems: WorkItem[];
    incompleteItems: WorkItem[];
    risks: Risk[];
}

export class SprintSummaryGenerator {
    private config: SprintSummaryGeneratorConfig;
    private previousVelocity?: number;

    constructor(config: SprintSummaryGeneratorConfig) {
        this.config = {
            outputDir: config.outputDir,
            sprintLengthDays: config.sprintLengthDays || 14,
        };
        this.loadPreviousVelocity();
    }

    /**
     * Load previous sprint velocity for comparison
     */
    private loadPreviousVelocity(): void {
        const velocityPath = path.join(this.config.outputDir, '.velocity.json');

        if (fs.existsSync(velocityPath)) {
            try {
                const data = JSON.parse(fs.readFileSync(velocityPath, 'utf8'));
                this.previousVelocity = data.velocity;
            } catch {
                // Ignore
            }
        }
    }

    /**
     * Save current velocity for future sprints
     */
    private saveVelocity(velocity: number): void {
        const velocityPath = path.join(this.config.outputDir, '.velocity.json');

        if (!fs.existsSync(this.config.outputDir)) {
            fs.mkdirSync(this.config.outputDir, { recursive: true });
        }

        fs.writeFileSync(velocityPath, JSON.stringify({
            velocity,
            date: new Date().toISOString()
        }), 'utf8');
    }

    /**
     * Generate sprint summary artifact
     */
    generate(workItems: WorkItem[], risks: Risk[], sprintName?: string): SprintSummaryArtifact {
        logger.info('Generating sprint summary...');

        const sprintStart = getSprintStart(this.config.sprintLengthDays);
        const sprintEnd = new Date(sprintStart);
        sprintEnd.setDate(sprintStart.getDate() + this.config.sprintLengthDays);

        // Filter items to current sprint
        const sprintItems = workItems.filter(item => {
            // Include if assigned to this sprint or updated during sprint
            if (item.sprintName && sprintName && item.sprintName.includes(sprintName)) {
                return true;
            }
            // Or if modified during sprint period
            return item.updatedAt >= sprintStart && item.updatedAt <= sprintEnd;
        });

        const completedItems = sprintItems.filter(i => i.status === 'done');
        const incompleteItems = sprintItems.filter(i => i.status !== 'done');

        const sprintData: SprintData = {
            name: sprintName || `Sprint ${formatDateHuman(sprintStart)}`,
            startDate: sprintStart,
            endDate: sprintEnd,
            allItems: sprintItems,
            completedItems,
            incompleteItems,
            risks,
        };

        const metrics = this.calculateMetrics(sprintData);
        const highlights = this.generateHighlights(sprintData);
        const lowlights = this.generateLowlights(sprintData);
        const recommendations = this.generateRecommendations(sprintData, metrics);

        const content = this.generateMarkdown(sprintData, metrics, highlights, lowlights, recommendations);
        const filename = generateArtifactFilename('sprint_summary', 'markdown');

        // Save velocity for next sprint
        this.saveVelocity(metrics.velocity);

        const artifact: SprintSummaryArtifact = {
            id: generateArtifactId('sprint_summary'),
            type: 'sprint_summary',
            format: 'markdown',
            title: `Sprint Summary: ${sprintData.name}`,
            generatedAt: new Date(),
            periodStart: sprintStart,
            periodEnd: sprintEnd,
            content,
            filename,
            sprintName: sprintData.name,
            metrics,
            highlights,
            lowlights,
            recommendations,
            completedItems,
            incompleteItems,
            workItems: sprintItems,
            risks,
        };

        return artifact;
    }

    /**
     * Calculate sprint metrics
     */
    private calculateMetrics(data: SprintData): SprintMetrics {
        const planned = data.allItems.length;
        const completed = data.completedItems.length;
        const carried = data.incompleteItems.filter(i =>
            i.createdAt < data.startDate && i.status !== 'done'
        ).length;
        const added = data.allItems.filter(i => i.createdAt >= data.startDate).length;

        // Calculate velocity (completed story points or just count)
        const velocity = completed;

        return {
            planned,
            completed,
            carried,
            added,
            velocity,
            previousVelocity: this.previousVelocity,
        };
    }

    /**
     * Generate sprint highlights
     */
    private generateHighlights(data: SprintData): string[] {
        const highlights: string[] = [];

        if (data.completedItems.length > 0) {
            highlights.push(`Completed ${data.completedItems.length} items this sprint`);
        }

        // High priority items completed
        const criticalCompleted = data.completedItems.filter(i => i.priority === 'critical' || i.priority === 'high');
        if (criticalCompleted.length > 0) {
            highlights.push(`Delivered ${criticalCompleted.length} high-priority items`);
        }

        // Fast turnaround items
        const fastItems = data.completedItems.filter(i => {
            const daysToComplete = daysBetween(i.createdAt, i.completedAt || new Date());
            return daysToComplete <= 2;
        });
        if (fastItems.length > 0) {
            highlights.push(`${fastItems.length} items completed within 2 days`);
        }

        // Team collaboration (items with multiple sources)
        const sources = new Set(data.completedItems.map(i => i.source));
        if (sources.size > 1) {
            highlights.push(`Cross-platform coordination: work tracked across ${sources.size} systems`);
        }

        // No blockers resolved
        const unblockedItems = data.completedItems.filter(i => i.blockedBy && i.blockedBy.length > 0);
        if (unblockedItems.length > 0) {
            highlights.push(`Resolved blockers on ${unblockedItems.length} items`);
        }

        return highlights.length > 0 ? highlights : ['Sprint completed'];
    }

    /**
     * Generate sprint lowlights
     */
    private generateLowlights(data: SprintData): string[] {
        const lowlights: string[] = [];

        // Carryover items
        const carriedOver = data.incompleteItems.filter(i => i.createdAt < data.startDate);
        if (carriedOver.length > 0) {
            lowlights.push(`${carriedOver.length} items carried over from previous sprint`);
        }

        // Blocked items
        const blocked = data.incompleteItems.filter(i => i.status === 'blocked');
        if (blocked.length > 0) {
            lowlights.push(`${blocked.length} items still blocked`);
        }

        // Overdue items
        const overdue = data.incompleteItems.filter(i =>
            i.dueDate && i.dueDate < new Date() && i.status !== 'done'
        );
        if (overdue.length > 0) {
            lowlights.push(`${overdue.length} items overdue`);
        }

        // Critical risks
        const criticalRisks = data.risks.filter(r => r.level === 'critical');
        if (criticalRisks.length > 0) {
            lowlights.push(`${criticalRisks.length} critical risks identified`);
        }

        // Scope creep (items added mid-sprint)
        const addedMidSprint = data.allItems.filter(i => i.createdAt > data.startDate).length;
        if (addedMidSprint > data.allItems.length * 0.3) {
            lowlights.push(`Significant scope creep: ${addedMidSprint} items added mid-sprint`);
        }

        return lowlights;
    }

    /**
     * Generate recommendations for next sprint
     */
    private generateRecommendations(data: SprintData, metrics: SprintMetrics): string[] {
        const recommendations: string[] = [];

        // Velocity trend
        if (metrics.previousVelocity) {
            if (metrics.velocity < metrics.previousVelocity * 0.8) {
                recommendations.push('Velocity decreased - review capacity and blockers');
            } else if (metrics.velocity > metrics.previousVelocity * 1.2) {
                recommendations.push('Great velocity improvement - consider slightly increasing sprint commitment');
            }
        }

        // Carryover recommendation
        if (metrics.carried > 2) {
            recommendations.push('High carryover - focus on completing in-progress items before starting new work');
        }

        // Scope creep
        if (metrics.added > metrics.planned * 0.3) {
            recommendations.push('Reduce mid-sprint additions - protect sprint scope');
        }

        // Completion rate
        const completionRate = metrics.planned > 0 ? metrics.completed / metrics.planned : 0;
        if (completionRate < 0.7) {
            recommendations.push('Consider reducing sprint commitment to improve predictability');
        } else if (completionRate > 0.95) {
            recommendations.push('Excellent completion rate - consider challenging the team with stretch goals');
        }

        // Risk management
        const highRisks = data.risks.filter(r => r.level === 'high' || r.level === 'critical');
        if (highRisks.length > 3) {
            recommendations.push('Multiple high-risk items - allocate time for risk mitigation');
        }

        // Blockers
        const blockedItems = data.incompleteItems.filter(i => i.status === 'blocked');
        if (blockedItems.length > 2) {
            recommendations.push('Prioritize blocker resolution at start of next sprint');
        }

        return recommendations.length > 0 ? recommendations : ['Continue current practices'];
    }

    /**
     * Generate markdown content
     */
    private generateMarkdown(
        data: SprintData,
        metrics: SprintMetrics,
        highlights: string[],
        lowlights: string[],
        recommendations: string[]
    ): string {
        const lines: string[] = [
            `# 📈 Sprint Summary: ${data.name}`,
            '',
            `> Period: ${formatDateHuman(data.startDate)} - ${formatDateHuman(data.endDate)}`,
            `> Generated: ${formatDateHuman(new Date())}`,
            '',
        ];

        // Key Metrics
        lines.push('## 📊 Key Metrics');
        lines.push('');
        lines.push('| Metric | Value |');
        lines.push('|--------|-------|');
        lines.push(`| Planned | ${metrics.planned} |`);
        lines.push(`| Completed | ${metrics.completed} |`);
        lines.push(`| Carried Over | ${metrics.carried} |`);
        lines.push(`| Added Mid-Sprint | ${metrics.added} |`);
        lines.push(`| Velocity | ${metrics.velocity} ${metrics.previousVelocity ? `(previous: ${metrics.previousVelocity})` : ''} |`);

        const completionRate = metrics.planned > 0 ? Math.round((metrics.completed / metrics.planned) * 100) : 0;
        lines.push(`| Completion Rate | ${completionRate}% |`);
        lines.push('');

        // Velocity Trend (if available)
        if (metrics.previousVelocity) {
            const change = metrics.velocity - metrics.previousVelocity;
            const emoji = change > 0 ? '📈' : change < 0 ? '📉' : '➡️';
            lines.push(`**Velocity Trend**: ${emoji} ${change > 0 ? '+' : ''}${change} from last sprint`);
            lines.push('');
        }

        // Highlights
        lines.push('## ✨ Highlights');
        lines.push('');
        for (const highlight of highlights) {
            lines.push(`- ${highlight}`);
        }
        lines.push('');

        // Lowlights
        if (lowlights.length > 0) {
            lines.push('## ⚠️ Areas for Improvement');
            lines.push('');
            for (const lowlight of lowlights) {
                lines.push(`- ${lowlight}`);
            }
            lines.push('');
        }

        // Completed Work
        lines.push('## ✅ Completed Work');
        lines.push('');
        if (data.completedItems.length > 0) {
            lines.push('| Item | Type | Priority | Owner |');
            lines.push('|------|------|----------|-------|');
            for (const item of data.completedItems.slice(0, 20)) {
                const priority = item.priority ? item.priority.charAt(0).toUpperCase() + item.priority.slice(1) : '-';
                lines.push(`| [${item.title}](${item.url}) | ${item.type} | ${priority} | ${item.assignee || '-'} |`);
            }
            if (data.completedItems.length > 20) {
                lines.push(`| ... and ${data.completedItems.length - 20} more | | | |`);
            }
        } else {
            lines.push('_No items completed this sprint_');
        }
        lines.push('');

        // Incomplete Work
        if (data.incompleteItems.length > 0) {
            lines.push('## 🔄 Carried to Next Sprint');
            lines.push('');
            lines.push('| Item | Status | Days in Progress | Risk |');
            lines.push('|------|--------|------------------|------|');
            for (const item of data.incompleteItems.slice(0, 10)) {
                const daysInProgress = daysBetween(item.startedAt || item.createdAt, new Date());
                const risk = data.risks.find(r => r.workItemId === item.id);
                const riskEmoji = risk ? ({ critical: '🔴', high: '🟠', medium: '🟡', low: '🟢' }[risk.level]) : '⚪';
                lines.push(`| [${item.title}](${item.url}) | ${item.status} | ${daysInProgress}d | ${riskEmoji} |`);
            }
            lines.push('');
        }

        // Recommendations
        lines.push('## 💡 Recommendations for Next Sprint');
        lines.push('');
        for (const rec of recommendations) {
            lines.push(`- ${rec}`);
        }
        lines.push('');

        // Risk Summary
        const criticalRisks = data.risks.filter(r => r.level === 'critical' || r.level === 'high');
        if (criticalRisks.length > 0) {
            lines.push('## ⚠️ Active High Risks');
            lines.push('');
            for (const risk of criticalRisks.slice(0, 5)) {
                const emoji = risk.level === 'critical' ? '🔴' : '🟠';
                lines.push(`- ${emoji} **${risk.title}**: ${risk.description}`);
            }
            lines.push('');
        }

        return lines.join('\n');
    }

    /**
     * Save artifact to file
     */
    async save(artifact: SprintSummaryArtifact): Promise<string> {
        const dir = this.config.outputDir;

        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        const filepath = path.join(dir, artifact.filename);
        fs.writeFileSync(filepath, artifact.content, 'utf8');

        artifact.filepath = filepath;
        logArtifact('Sprint Summary', filepath);

        return filepath;
    }
}
