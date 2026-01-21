/**
 * Risk log update generator
 * Maintains and updates a risk log document
 */

import { Risk, RiskLevel, getCategoryLabel } from '../models/risk';
import {
    RiskLogArtifact,
    RiskLogEntry,
    generateArtifactId,
    generateArtifactFilename
} from '../models/artifact';
import { formatDateHuman, formatDate } from '../utils/date-utils';
import { logger, logArtifact } from '../utils/logger';
import fs from 'fs';
import path from 'path';

export interface RiskLogGeneratorConfig {
    outputDir: string;
}

interface PreviousRiskState {
    [riskId: string]: {
        score: number;
        level: RiskLevel;
        lastSeen: Date;
        resolved: boolean;
    };
}

export class RiskLogGenerator {
    private config: RiskLogGeneratorConfig;
    private previousState: PreviousRiskState = {};

    constructor(config: RiskLogGeneratorConfig) {
        this.config = config;
        this.loadPreviousState();
    }

    /**
     * Load previous risk state from storage
     */
    private loadPreviousState(): void {
        const statePath = path.join(this.config.outputDir, '.risk-state.json');

        if (fs.existsSync(statePath)) {
            try {
                const data = fs.readFileSync(statePath, 'utf8');
                this.previousState = JSON.parse(data);
                logger.info(`Loaded previous risk state with ${Object.keys(this.previousState).length} entries`);
            } catch {
                this.previousState = {};
            }
        }
    }

    /**
     * Save current risk state for future comparisons
     */
    private saveState(risks: Risk[]): void {
        const statePath = path.join(this.config.outputDir, '.risk-state.json');

        const newState: PreviousRiskState = {};
        for (const risk of risks) {
            newState[risk.id] = {
                score: risk.score,
                level: risk.level,
                lastSeen: new Date(),
                resolved: false,
            };
        }

        // Mark risks not in current batch as potentially resolved
        for (const [id, state] of Object.entries(this.previousState)) {
            if (!newState[id]) {
                newState[id] = { ...state, resolved: true };
            }
        }

        if (!fs.existsSync(this.config.outputDir)) {
            fs.mkdirSync(this.config.outputDir, { recursive: true });
        }

        fs.writeFileSync(statePath, JSON.stringify(newState, null, 2), 'utf8');
        this.previousState = newState;
    }

    /**
     * Generate risk log artifact from current risks
     */
    generate(risks: Risk[]): RiskLogArtifact {
        logger.info('Generating risk log update...');

        const entries = risks.map(r => this.riskToEntry(r));

        // Identify resolved risks
        const resolvedEntries = this.getResolvedEntries();
        entries.push(...resolvedEntries);

        // Sort: new/escalated first, then by score
        entries.sort((a, b) => {
            const actionOrder = { escalated: 0, new: 1, updated: 2, resolved: 3 };
            if (actionOrder[a.action] !== actionOrder[b.action]) {
                return actionOrder[a.action] - actionOrder[b.action];
            }
            return b.risk.score - a.risk.score;
        });

        const summary = this.calculateSummary(risks, entries);
        const content = this.generateMarkdown(entries, summary);
        const filename = generateArtifactFilename('risk_log', 'markdown');

        const artifact: RiskLogArtifact = {
            id: generateArtifactId('risk_log'),
            type: 'risk_log',
            format: 'markdown',
            title: 'Risk Log Update',
            generatedAt: new Date(),
            content,
            filename,
            entries,
            summary,
            risks,
        };

        // Save state for future comparisons
        this.saveState(risks);

        return artifact;
    }

    /**
     * Convert a risk to a log entry
     */
    private riskToEntry(risk: Risk): RiskLogEntry {
        const previous = this.previousState[risk.id];

        let action: RiskLogEntry['action'] = 'new';
        let previousScore: number | undefined;
        let notes: string | undefined;

        if (previous) {
            previousScore = previous.score;
            const scoreDiff = risk.score - previous.score;

            if (scoreDiff >= 15) {
                action = 'escalated';
                notes = `Risk escalated: score increased from ${previous.score} to ${risk.score} (+${scoreDiff})`;
            } else if (Math.abs(scoreDiff) >= 5) {
                action = 'updated';
                notes = scoreDiff > 0
                    ? `Score increased from ${previous.score} to ${risk.score}`
                    : `Score decreased from ${previous.score} to ${risk.score}`;
            } else {
                action = 'updated';
            }
        } else {
            notes = 'New risk identified';
        }

        return { risk, action, previousScore, notes };
    }

    /**
     * Get entries for resolved risks
     */
    private getResolvedEntries(): RiskLogEntry[] {
        const entries: RiskLogEntry[] = [];

        // This would require tracking which risks are no longer present
        // For now, we just return empty - full implementation would compare with previous run

        return entries;
    }

    /**
     * Calculate summary statistics
     */
    private calculateSummary(risks: Risk[], entries: RiskLogEntry[]): RiskLogArtifact['summary'] {
        return {
            totalRisks: risks.length,
            criticalCount: risks.filter(r => r.level === 'critical').length,
            highCount: risks.filter(r => r.level === 'high').length,
            newThisPeriod: entries.filter(e => e.action === 'new').length,
            resolvedThisPeriod: entries.filter(e => e.action === 'resolved').length,
        };
    }

    /**
     * Generate markdown content
     */
    private generateMarkdown(entries: RiskLogEntry[], summary: RiskLogArtifact['summary']): string {
        const now = new Date();
        const lines: string[] = [
            '# 📊 Risk Log Update',
            '',
            `> Generated: ${formatDateHuman(now)}`,
            '',
        ];

        // Executive Summary
        lines.push('## Executive Summary');
        lines.push('');
        lines.push(`| Metric | Value |`);
        lines.push(`|--------|-------|`);
        lines.push(`| Total Active Risks | ${summary.totalRisks} |`);
        lines.push(`| 🔴 Critical | ${summary.criticalCount} |`);
        lines.push(`| 🟠 High | ${summary.highCount} |`);
        lines.push(`| 🆕 New This Period | ${summary.newThisPeriod} |`);
        lines.push(`| ✅ Resolved This Period | ${summary.resolvedThisPeriod} |`);
        lines.push('');

        if (entries.length === 0) {
            lines.push('✅ No risks to report!');
            return lines.join('\n');
        }

        // Escalated & Critical Risks
        const escalated = entries.filter(e => e.action === 'escalated' || e.risk.level === 'critical');
        if (escalated.length > 0) {
            lines.push('## ⚠️ Requires Immediate Attention');
            lines.push('');
            for (const entry of escalated) {
                this.appendRiskEntry(lines, entry);
            }
        }

        // New Risks
        const newRisks = entries.filter(e => e.action === 'new' && e.risk.level !== 'critical');
        if (newRisks.length > 0) {
            lines.push('## 🆕 New Risks Identified');
            lines.push('');
            for (const entry of newRisks) {
                this.appendRiskEntry(lines, entry);
            }
        }

        // Updated Risks
        const updated = entries.filter(e => e.action === 'updated' && !escalated.includes(e));
        if (updated.length > 0) {
            lines.push('## 📝 Updated Risks');
            lines.push('');
            lines.push('| Item | Level | Score | Change | Category |');
            lines.push('|------|-------|-------|--------|----------|');
            for (const entry of updated) {
                const change = entry.previousScore
                    ? (entry.risk.score > entry.previousScore ? `↑ +${entry.risk.score - entry.previousScore}` : `↓ ${entry.risk.score - entry.previousScore}`)
                    : 'New';
                const levelEmoji = { critical: '🔴', high: '🟠', medium: '🟡', low: '🟢' }[entry.risk.level];
                lines.push(`| ${entry.risk.title} | ${levelEmoji} ${entry.risk.level} | ${entry.risk.score} | ${change} | ${getCategoryLabel(entry.risk.category)} |`);
            }
            lines.push('');
        }

        // Resolved Risks
        const resolved = entries.filter(e => e.action === 'resolved');
        if (resolved.length > 0) {
            lines.push('## ✅ Resolved Risks');
            lines.push('');
            for (const entry of resolved) {
                lines.push(`- ~~${entry.risk.title}~~ (was ${entry.risk.level})`);
            }
            lines.push('');
        }

        // Full Risk Table
        lines.push('## Full Risk Register');
        lines.push('');
        lines.push('| # | Item | Level | Score | Category | Owner | Actions |');
        lines.push('|---|------|-------|-------|----------|-------|---------|');

        let index = 1;
        for (const entry of entries.filter(e => e.action !== 'resolved')) {
            const r = entry.risk;
            const levelEmoji = { critical: '🔴', high: '🟠', medium: '🟡', low: '🟢' }[r.level];
            const owner = r.workItem.assignee || '_Unassigned_';
            const topAction = r.suggestedActions[0] || '-';
            lines.push(`| ${index++} | [${r.title}](${r.workItem.url}) | ${levelEmoji} | ${r.score} | ${getCategoryLabel(r.category)} | ${owner} | ${topAction} |`);
        }
        lines.push('');

        return lines.join('\n');
    }

    /**
     * Append a detailed risk entry to the lines
     */
    private appendRiskEntry(lines: string[], entry: RiskLogEntry): void {
        const r = entry.risk;
        const levelEmoji = { critical: '🔴', high: '🟠', medium: '🟡', low: '🟢' }[r.level];

        lines.push(`### ${levelEmoji} ${r.title}`);
        lines.push('');
        lines.push(`- **Level**: ${r.level.toUpperCase()} (Score: ${r.score})`);
        lines.push(`- **Category**: ${getCategoryLabel(r.category)}`);
        lines.push(`- **Owner**: ${r.workItem.assignee || '_Unassigned_'}`);
        lines.push(`- **Impact**: ${r.impact}`);
        lines.push(`- **Link**: [View →](${r.workItem.url})`);

        if (entry.notes) {
            lines.push(`- **Note**: ${entry.notes}`);
        }

        lines.push('');
        lines.push('**Recommended Actions:**');
        for (const action of r.suggestedActions) {
            lines.push(`- [ ] ${action}`);
        }
        lines.push('');
        lines.push('---');
        lines.push('');
    }

    /**
     * Save artifact to file
     */
    async save(artifact: RiskLogArtifact): Promise<string> {
        const dir = this.config.outputDir;

        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        const filepath = path.join(dir, artifact.filename);
        fs.writeFileSync(filepath, artifact.content, 'utf8');

        artifact.filepath = filepath;
        logArtifact('Risk Log', filepath);

        return filepath;
    }
}
