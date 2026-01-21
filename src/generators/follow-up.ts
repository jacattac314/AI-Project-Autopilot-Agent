/**
 * Follow-up message generator
 * Creates actionable follow-up messages for stalled work items
 */

import { WorkItem } from '../models/work-item';
import { Risk } from '../models/risk';
import {
    FollowUpArtifact,
    FollowUpItem,
    generateArtifactId,
    generateArtifactFilename
} from '../models/artifact';
import { daysSince, formatDateHuman, getRelativeTime } from '../utils/date-utils';
import { logger, logArtifact } from '../utils/logger';
import fs from 'fs';
import path from 'path';

export interface FollowUpGeneratorConfig {
    outputDir: string;
}

export class FollowUpGenerator {
    private config: FollowUpGeneratorConfig;

    constructor(config: FollowUpGeneratorConfig) {
        this.config = config;
    }

    /**
     * Generate follow-up artifact from risks
     */
    generate(risks: Risk[]): FollowUpArtifact {
        logger.info('Generating follow-up messages...');

        const items = risks
            .filter(r => r.score >= 20) // Only significant risks
            .map(r => this.riskToFollowUpItem(r))
            .sort((a, b) => {
                // Sort by urgency, then by days since activity
                const urgencyOrder = { high: 0, medium: 1, low: 2 };
                if (urgencyOrder[a.urgency] !== urgencyOrder[b.urgency]) {
                    return urgencyOrder[a.urgency] - urgencyOrder[b.urgency];
                }
                return b.daysSinceActivity - a.daysSinceActivity;
            });

        const content = this.generateMarkdown(items);
        const filename = generateArtifactFilename('follow_up', 'markdown');

        const artifact: FollowUpArtifact = {
            id: generateArtifactId('follow_up'),
            type: 'follow_up',
            format: 'markdown',
            title: 'Follow-up Actions',
            generatedAt: new Date(),
            content,
            filename,
            items,
            workItems: items.map(i => i.workItem),
            risks,
        };

        return artifact;
    }

    /**
     * Convert a risk to a follow-up item
     */
    private riskToFollowUpItem(risk: Risk): FollowUpItem {
        const { workItem } = risk;
        const daysInactive = daysSince(workItem.updatedAt);

        const urgency: 'low' | 'medium' | 'high' =
            risk.score >= 60 ? 'high' :
                risk.score >= 35 ? 'medium' : 'low';

        return {
            workItem,
            reason: risk.description,
            daysSinceActivity: daysInactive,
            suggestedMessage: this.generateMessage(workItem, risk, daysInactive),
            urgency,
        };
    }

    /**
     * Generate a follow-up message for a work item
     */
    private generateMessage(item: WorkItem, risk: Risk, daysInactive: number): string {
        const assignee = item.assignee || 'team';
        const itemType = item.type.replace('_', ' ');

        const templates = {
            stalled_work: [
                `Hi ${assignee}, checking in on "${item.title}". It's been ${daysInactive} days since the last update. Are there any blockers I can help with?`,
                `Hey ${assignee}, quick sync on "${item.title}" - noticed it hasn't had activity in ${daysInactive} days. How's it progressing?`,
            ],
            blocked_item: [
                `Hi ${assignee}, I see "${item.title}" is blocked. What's needed to unblock this? Happy to help escalate if needed.`,
                `Checking on "${item.title}" - it's been blocked for a while. Do you need support removing the blockers?`,
            ],
            review_bottleneck: [
                `Hi team, "${item.title}" has been awaiting review for ${daysInactive} days. Could someone take a look today?`,
                `PR "${item.title}" needs review - been waiting ${daysInactive} days. This is blocking the next phase of work.`,
            ],
            deadline_risk: [
                `Hi ${assignee}, "${item.title}" is at risk due in ${formatDateHuman(item.dueDate!)}. What's the status? Do we need to adjust scope or deadline?`,
                `Flagging "${item.title}" - deadline approaching and we need to ensure it's on track. Any updates?`,
            ],
            default: [
                `Hi ${assignee}, following up on "${item.title}". Could you provide a status update?`,
            ],
        };

        const categoryTemplates = templates[risk.category as keyof typeof templates] || templates.default;
        return categoryTemplates[Math.floor(Math.random() * categoryTemplates.length)];
    }

    /**
     * Generate markdown content
     */
    private generateMarkdown(items: FollowUpItem[]): string {
        const now = new Date();
        const lines: string[] = [
            '# 📬 Follow-up Actions',
            '',
            `> Generated: ${formatDateHuman(now)}`,
            '',
        ];

        if (items.length === 0) {
            lines.push('✅ No follow-ups needed at this time!');
            return lines.join('\n');
        }

        // Summary
        const high = items.filter(i => i.urgency === 'high').length;
        const medium = items.filter(i => i.urgency === 'medium').length;
        const low = items.filter(i => i.urgency === 'low').length;

        lines.push('## Summary');
        lines.push('');
        lines.push(`| Urgency | Count |`);
        lines.push(`|---------|-------|`);
        lines.push(`| 🔴 High | ${high} |`);
        lines.push(`| 🟡 Medium | ${medium} |`);
        lines.push(`| 🟢 Low | ${low} |`);
        lines.push('');

        // Group by urgency
        const groups: Record<string, FollowUpItem[]> = {
            high: items.filter(i => i.urgency === 'high'),
            medium: items.filter(i => i.urgency === 'medium'),
            low: items.filter(i => i.urgency === 'low'),
        };

        for (const [urgency, groupItems] of Object.entries(groups)) {
            if (groupItems.length === 0) continue;

            const emoji = urgency === 'high' ? '🔴' : urgency === 'medium' ? '🟡' : '🟢';
            lines.push(`## ${emoji} ${urgency.charAt(0).toUpperCase() + urgency.slice(1)} Priority`);
            lines.push('');

            for (const item of groupItems) {
                lines.push(`### ${item.workItem.title}`);
                lines.push('');
                lines.push(`- **Source**: ${item.workItem.source.toUpperCase()}`);
                lines.push(`- **Assignee**: ${item.workItem.assignee || '_Unassigned_'}`);
                lines.push(`- **Status**: ${item.workItem.status}`);
                lines.push(`- **Days Inactive**: ${item.daysSinceActivity}`);
                lines.push(`- **Reason**: ${item.reason}`);
                lines.push(`- **Link**: [View →](${item.workItem.url})`);
                lines.push('');
                lines.push('**Suggested Message:**');
                lines.push('');
                lines.push(`> ${item.suggestedMessage}`);
                lines.push('');
                lines.push('---');
                lines.push('');
            }
        }

        return lines.join('\n');
    }

    /**
     * Save artifact to file
     */
    async save(artifact: FollowUpArtifact): Promise<string> {
        const dir = this.config.outputDir;

        if (!fs.existsSync(dir)) {
            fs.mkdirSync(dir, { recursive: true });
        }

        const filepath = path.join(dir, artifact.filename);
        fs.writeFileSync(filepath, artifact.content, 'utf8');

        artifact.filepath = filepath;
        logArtifact('Follow-up', filepath);

        return filepath;
    }
}
