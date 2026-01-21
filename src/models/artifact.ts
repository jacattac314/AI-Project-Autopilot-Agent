/**
 * Artifact model for generated PM documents
 */

import { Risk } from './risk';
import { WorkItem } from './work-item';

export type ArtifactType = 'follow_up' | 'risk_log' | 'sprint_summary';
export type ArtifactFormat = 'markdown' | 'json' | 'html';

export interface Artifact {
    id: string;
    type: ArtifactType;
    format: ArtifactFormat;

    // Metadata
    title: string;
    generatedAt: Date;
    periodStart?: Date;
    periodEnd?: Date;

    // Content
    content: string;

    // Source data
    workItems?: WorkItem[];
    risks?: Risk[];

    // File info
    filename: string;
    filepath?: string;
}

// Follow-up specific types
export interface FollowUpItem {
    workItem: WorkItem;
    reason: string;
    daysSinceActivity: number;
    suggestedMessage: string;
    urgency: 'low' | 'medium' | 'high';
}

export interface FollowUpArtifact extends Artifact {
    type: 'follow_up';
    items: FollowUpItem[];
}

// Risk log specific types
export interface RiskLogEntry {
    risk: Risk;
    action: 'new' | 'updated' | 'resolved' | 'escalated';
    previousScore?: number;
    notes?: string;
}

export interface RiskLogArtifact extends Artifact {
    type: 'risk_log';
    entries: RiskLogEntry[];
    summary: {
        totalRisks: number;
        criticalCount: number;
        highCount: number;
        newThisPeriod: number;
        resolvedThisPeriod: number;
    };
}

// Sprint summary specific types
export interface SprintMetrics {
    planned: number;
    completed: number;
    carried: number;
    added: number;
    velocity: number;
    previousVelocity?: number;
}

export interface SprintSummaryArtifact extends Artifact {
    type: 'sprint_summary';
    sprintName: string;
    metrics: SprintMetrics;
    highlights: string[];
    lowlights: string[];
    recommendations: string[];
    completedItems: WorkItem[];
    incompleteItems: WorkItem[];
}

/**
 * Generate a unique artifact ID
 */
export function generateArtifactId(type: ArtifactType, date: Date = new Date()): string {
    const dateStr = date.toISOString().split('T')[0];
    const rand = Math.random().toString(36).substring(2, 8);
    return `${type}-${dateStr}-${rand}`;
}

/**
 * Generate a filename for an artifact
 */
export function generateArtifactFilename(type: ArtifactType, format: ArtifactFormat, date: Date = new Date()): string {
    const dateStr = date.toISOString().split('T')[0];
    const extension = format === 'markdown' ? 'md' : format;
    return `${type}-${dateStr}.${extension}`;
}
