/**
 * AI Prompts - Template library for AI-powered artifact generation
 */

export const PROMPTS = {
    // System prompts
    FOLLOW_UP_SYSTEM: `You are a helpful project manager assistant. Generate concise, professional, and friendly follow-up messages for stalled work items. Keep messages:
- Brief (2-3 sentences max)
- Non-accusatory and supportive
- Action-oriented with a clear ask
- Include an offer to help if blocked

Response format: Just the message text, no quotes or prefixes.`,

    RISK_ANALYSIS_SYSTEM: `You are a senior PM analyst. Provide brief, actionable risk analysis. Focus on:
- Key patterns and trends
- Highest priority concerns
- Specific, actionable recommendations

Use clear headers and bullet points. Be executive-ready.`,

    SPRINT_SUMMARY_SYSTEM: `You are a PM writing sprint summaries for stakeholders. Write professional narratives that:
- Summarize progress concisely
- Highlight key accomplishments
- Note concerns without over-alarming
- Maintain positive but honest tone

Format with clear sections for Highlights, Progress, and Concerns.`,

    ESCALATION_SYSTEM: `You are a PM advisor helping decide when to escalate issues. Consider:
- Duration of the block
- Business impact
- Available mitigations
- Stakeholder context

Provide a clear recommendation with reasoning.`,

    // User prompt templates
    templates: {
        followUp: (context: {
            title: string;
            assignee: string;
            daysSinceUpdate: number;
            status: string;
            blockers?: string[];
            source: string;
        }) => `Generate a follow-up message for this stalled work item:

Item: ${context.title}
Source: ${context.source}
Assignee: ${context.assignee || 'Unassigned'}
Current Status: ${context.status}
Days Without Update: ${context.daysSinceUpdate}
${context.blockers?.length ? `Known Blockers: ${context.blockers.join(', ')}` : ''}

Write a friendly, professional follow-up.`,

        riskAssessment: (context: {
            totalItems: number;
            byRiskLevel: Record<string, number>;
            topRisks: Array<{ title: string; score: number; category: string }>;
            trends: { improving: number; worsening: number; stable: number };
        }) => `Assess the project risk profile:

Total Active Items: ${context.totalItems}

Risk Distribution:
- Critical: ${context.byRiskLevel.critical || 0}
- High: ${context.byRiskLevel.high || 0}
- Medium: ${context.byRiskLevel.medium || 0}
- Low: ${context.byRiskLevel.low || 0}

Top 5 Risk Items:
${context.topRisks.map((r, i) => `${i + 1}. "${r.title}" (Score: ${r.score}, Category: ${r.category})`).join('\n')}

Trends:
- Improving: ${context.trends.improving} items
- Worsening: ${context.trends.worsening} items
- Stable: ${context.trends.stable} items

Provide a risk assessment summary with key observations and recommendations.`,

        sprintSummary: (context: {
            sprintName: string;
            sprintGoal?: string;
            dates: { start: string; end: string };
            metrics: {
                planned: number;
                completed: number;
                added: number;
                removed: number;
                velocity: number;
            };
            highlights: string[];
            blockers: string[];
            carryOver: string[];
        }) => `Write a sprint summary:

Sprint: ${context.sprintName}
${context.sprintGoal ? `Goal: ${context.sprintGoal}` : ''}
Period: ${context.dates.start} to ${context.dates.end}

Metrics:
- Planned: ${context.metrics.planned} items
- Completed: ${context.metrics.completed} items
- Added Mid-Sprint: ${context.metrics.added}
- Removed: ${context.metrics.removed}
- Velocity: ${context.metrics.velocity} points

Highlights:
${context.highlights.length ? context.highlights.map((h) => `- ${h}`).join('\n') : '- None specified'}

Blockers & Issues:
${context.blockers.length ? context.blockers.map((b) => `- ${b}`).join('\n') : '- None'}

Carrying Over:
${context.carryOver.length ? context.carryOver.map((c) => `- ${c}`).join('\n') : '- None'}

Write a professional sprint summary suitable for stakeholder communication.`,

        escalationRecommendation: (context: {
            title: string;
            daysSinceBlocked: number;
            blockerDetails: string;
            assignee: string;
            priority: string;
            businessImpact?: string;
        }) => `Should this item be escalated?

Item: ${context.title}
Priority: ${context.priority}
Assignee: ${context.assignee || 'Unassigned'}
Days Blocked: ${context.daysSinceBlocked}
Blocker Details: ${context.blockerDetails}
${context.businessImpact ? `Business Impact: ${context.businessImpact}` : ''}

Provide:
1. Escalation recommendation (Yes/No/Monitor)
2. Reasoning (2-3 sentences)
3. Suggested next steps`,
    },
};

export type PromptTemplate = keyof typeof PROMPTS.templates;
