/**
 * AI Provider - Abstraction layer for LLM integration
 * Supports OpenAI GPT-4 and Anthropic Claude
 */

import OpenAI from 'openai';
import { logger } from '../utils/logger';

export type AIProvider = 'openai' | 'anthropic';

export interface AIConfig {
    provider: AIProvider;
    apiKey: string;
    model?: string;
    maxTokens?: number;
    temperature?: number;
}

export interface AIMessage {
    role: 'system' | 'user' | 'assistant';
    content: string;
}

export interface AIResponse {
    content: string;
    usage?: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
    };
}

export class AIService {
    private config: AIConfig;
    private openai?: OpenAI;

    constructor(config: AIConfig) {
        this.config = {
            model: config.provider === 'openai' ? 'gpt-4-turbo-preview' : 'claude-3-opus-20240229',
            maxTokens: 1024,
            temperature: 0.7,
            ...config,
        };

        if (config.provider === 'openai') {
            this.openai = new OpenAI({
                apiKey: config.apiKey,
            });
        }
    }

    /**
     * Generate a completion from the AI model
     */
    async complete(messages: AIMessage[]): Promise<AIResponse> {
        logger.debug(`AI request: ${messages.length} messages`);

        if (this.config.provider === 'openai' && this.openai) {
            return this.completeOpenAI(messages);
        } else if (this.config.provider === 'anthropic') {
            return this.completeAnthropic(messages);
        }

        throw new Error(`Unsupported AI provider: ${this.config.provider}`);
    }

    private async completeOpenAI(messages: AIMessage[]): Promise<AIResponse> {
        const response = await this.openai!.chat.completions.create({
            model: this.config.model!,
            messages: messages.map((m) => ({
                role: m.role,
                content: m.content,
            })),
            max_tokens: this.config.maxTokens,
            temperature: this.config.temperature,
        });

        const content = response.choices[0]?.message?.content || '';

        return {
            content,
            usage: response.usage
                ? {
                    promptTokens: response.usage.prompt_tokens,
                    completionTokens: response.usage.completion_tokens,
                    totalTokens: response.usage.total_tokens,
                }
                : undefined,
        };
    }

    private async completeAnthropic(messages: AIMessage[]): Promise<AIResponse> {
        // For Anthropic, we use the Messages API via HTTP
        const systemMessage = messages.find((m) => m.role === 'system');
        const chatMessages = messages.filter((m) => m.role !== 'system');

        const response = await fetch('https://api.anthropic.com/v1/messages', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-api-key': this.config.apiKey,
                'anthropic-version': '2023-06-01',
            },
            body: JSON.stringify({
                model: this.config.model,
                max_tokens: this.config.maxTokens,
                system: systemMessage?.content,
                messages: chatMessages.map((m) => ({
                    role: m.role === 'user' ? 'user' : 'assistant',
                    content: m.content,
                })),
            }),
        });

        if (!response.ok) {
            const error = await response.text();
            throw new Error(`Anthropic API error: ${error}`);
        }

        const data = await response.json() as {
            content?: Array<{ text?: string }>;
            usage?: { input_tokens: number; output_tokens: number };
        };
        const content = data.content?.[0]?.text || '';

        return {
            content,
            usage: data.usage
                ? {
                    promptTokens: data.usage.input_tokens,
                    completionTokens: data.usage.output_tokens,
                    totalTokens: data.usage.input_tokens + data.usage.output_tokens,
                }
                : undefined,
        };
    }

    /**
     * Generate a follow-up message for a stalled work item
     */
    async generateFollowUp(context: {
        title: string;
        description?: string;
        assignee?: string;
        daysSinceUpdate: number;
        status: string;
        blockers?: string[];
    }): Promise<string> {
        const messages: AIMessage[] = [
            {
                role: 'system',
                content: `You are a helpful project manager assistant. Generate concise, professional, and friendly follow-up messages for stalled work items. Keep messages:
- Brief (2-3 sentences max)
- Non-accusatory and supportive
- Action-oriented with a clear ask
- Include an offer to help if blocked`,
            },
            {
                role: 'user',
                content: `Generate a follow-up message for this work item:

Title: ${context.title}
${context.description ? `Description: ${context.description}` : ''}
Assignee: ${context.assignee || 'Unassigned'}
Status: ${context.status}
Days since update: ${context.daysSinceUpdate}
${context.blockers?.length ? `Blockers: ${context.blockers.join(', ')}` : ''}

Generate a friendly but purposeful follow-up message.`,
            },
        ];

        const response = await this.complete(messages);
        return response.content.trim();
    }

    /**
     * Generate a risk analysis summary
     */
    async generateRiskAnalysis(context: {
        totalItems: number;
        criticalCount: number;
        highCount: number;
        stalledItems: Array<{ title: string; daysSinceUpdate: number }>;
        blockedItems: Array<{ title: string; blockers: string[] }>;
    }): Promise<string> {
        const messages: AIMessage[] = [
            {
                role: 'system',
                content: `You are a senior PM analyst. Provide a brief, actionable risk analysis summary. Focus on:
- Key patterns in the data
- Highest priority concerns
- 2-3 specific recommendations
Keep it concise and executive-ready.`,
            },
            {
                role: 'user',
                content: `Analyze these project health metrics:

Total Work Items: ${context.totalItems}
Critical Risk Items: ${context.criticalCount}
High Risk Items: ${context.highCount}

Stalled Items (${context.stalledItems.length}):
${context.stalledItems.slice(0, 5).map((i) => `- "${i.title}" (${i.daysSinceUpdate} days stalled)`).join('\n')}
${context.stalledItems.length > 5 ? `... and ${context.stalledItems.length - 5} more` : ''}

Blocked Items (${context.blockedItems.length}):
${context.blockedItems.slice(0, 5).map((i) => `- "${i.title}" blocked by: ${i.blockers.join(', ')}`).join('\n')}
${context.blockedItems.length > 5 ? `... and ${context.blockedItems.length - 5} more` : ''}

Provide a concise risk analysis and recommendations.`,
            },
        ];

        const response = await this.complete(messages);
        return response.content.trim();
    }

    /**
     * Generate sprint summary narrative
     */
    async generateSprintNarrative(context: {
        sprintName: string;
        completedCount: number;
        inProgressCount: number;
        blockedCount: number;
        velocity: number;
        highlights: string[];
        concerns: string[];
    }): Promise<string> {
        const messages: AIMessage[] = [
            {
                role: 'system',
                content: `You are a PM writing a sprint summary for stakeholders. Write a brief, professional narrative that:
- Summarizes progress in 2-3 sentences
- Highlights key accomplishments
- Notes any concerns or blockers
- Uses positive but honest tone`,
            },
            {
                role: 'user',
                content: `Write a sprint summary narrative:

Sprint: ${context.sprintName}
Completed: ${context.completedCount} items
In Progress: ${context.inProgressCount} items
Blocked: ${context.blockedCount} items
Velocity: ${context.velocity} points

Highlights:
${context.highlights.map((h) => `- ${h}`).join('\n')}

Concerns:
${context.concerns.map((c) => `- ${c}`).join('\n')}

Write a concise 2-3 paragraph summary.`,
            },
        ];

        const response = await this.complete(messages);
        return response.content.trim();
    }

    /**
     * Test connection to the AI provider
     */
    async testConnection(): Promise<boolean> {
        try {
            await this.complete([
                { role: 'user', content: 'Say "OK" if you can hear me.' },
            ]);
            return true;
        } catch (error) {
            logger.error('AI connection test failed:', error);
            return false;
        }
    }
}
