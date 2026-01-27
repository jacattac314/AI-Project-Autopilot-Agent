import { describe, it, expect } from 'vitest';
import {
    AutopilotError,
    ConfigurationError,
    ClientError,
    AnalysisError,
    GenerationError,
    OutputError,
} from './errors';

describe('AutopilotError', () => {
    it('should set name and message', () => {
        const err = new AutopilotError('test error');
        expect(err.name).toBe('AutopilotError');
        expect(err.message).toBe('test error');
    });

    it('should store cause', () => {
        const cause = new Error('original');
        const err = new AutopilotError('wrapped', cause);
        expect(err.cause).toBe(cause);
    });

    it('should be instanceof Error', () => {
        const err = new AutopilotError('test');
        expect(err).toBeInstanceOf(Error);
    });
});

describe('ConfigurationError', () => {
    it('should store field name', () => {
        const err = new ConfigurationError('bad config', 'notion.apiKey');
        expect(err.field).toBe('notion.apiKey');
        expect(err.name).toBe('ConfigurationError');
    });

    it('should be instanceof AutopilotError', () => {
        const err = new ConfigurationError('test');
        expect(err).toBeInstanceOf(AutopilotError);
    });
});

describe('ClientError', () => {
    it('should store source', () => {
        const err = new ClientError('fetch failed', 'github');
        expect(err.source).toBe('github');
        expect(err.name).toBe('ClientError');
    });

    it('should accept cause', () => {
        const cause = new Error('network');
        const err = new ClientError('fetch failed', 'jira', cause);
        expect(err.cause).toBe(cause);
    });
});

describe('AnalysisError', () => {
    it('should set correct name', () => {
        const err = new AnalysisError('analysis failed');
        expect(err.name).toBe('AnalysisError');
    });
});

describe('GenerationError', () => {
    it('should store artifact type', () => {
        const err = new GenerationError('gen failed', 'follow_up');
        expect(err.artifactType).toBe('follow_up');
        expect(err.name).toBe('GenerationError');
    });
});

describe('OutputError', () => {
    it('should store target', () => {
        const err = new OutputError('send failed', 'slack');
        expect(err.target).toBe('slack');
        expect(err.name).toBe('OutputError');
    });
});
