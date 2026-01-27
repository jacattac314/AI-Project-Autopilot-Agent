/**
 * Custom error types for the autopilot agent
 */

export class AutopilotError extends Error {
    constructor(message: string, public readonly cause?: unknown) {
        super(message);
        this.name = 'AutopilotError';
    }
}

export class ConfigurationError extends AutopilotError {
    constructor(message: string, public readonly field?: string, cause?: unknown) {
        super(message, cause);
        this.name = 'ConfigurationError';
    }
}

export class ClientError extends AutopilotError {
    constructor(
        message: string,
        public readonly source: 'notion' | 'jira' | 'github',
        cause?: unknown
    ) {
        super(message, cause);
        this.name = 'ClientError';
    }
}

export class AnalysisError extends AutopilotError {
    constructor(message: string, cause?: unknown) {
        super(message, cause);
        this.name = 'AnalysisError';
    }
}

export class GenerationError extends AutopilotError {
    constructor(
        message: string,
        public readonly artifactType?: string,
        cause?: unknown
    ) {
        super(message, cause);
        this.name = 'GenerationError';
    }
}

export class OutputError extends AutopilotError {
    constructor(
        message: string,
        public readonly target?: string,
        cause?: unknown
    ) {
        super(message, cause);
        this.name = 'OutputError';
    }
}
