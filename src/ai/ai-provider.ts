/**
 * AI Provider interface - abstraction for swappable AI backends
 */

export interface AIProviderResponse {
    text: string;
    tokensUsed?: number;
}

export interface AIProvider {
    /** Generate a completion given a system prompt and user prompt */
    generateCompletion(system: string, prompt: string): Promise<AIProviderResponse>;
}
