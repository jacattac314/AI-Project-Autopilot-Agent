# Refactoring Plan: AI Project Autopilot Agent

## Current State Summary

The codebase is a **~4,500 LOC TypeScript application** with clean separation of concerns across clients, analyzers, generators, and output services. It aggregates work items from Notion, Jira, and GitHub, scores risks, and generates AI-powered reports.

**What works well:** Modular architecture, unified data model, multi-platform support, structured logging, demo mode.

**What needs improvement:** Zero test coverage, unused Zod dependency, `any` types in API clients, magic numbers, tight I/O coupling, weak config validation, inconsistent error handling.

---

## Phase 1: Foundation — Testing & Validation (Priority: Critical)

### 1.1 Add Unit Test Suite
- **Files:** Create `src/**/*.test.ts` alongside each module
- **Key targets:**
  - `src/analyzers/risk-scorer.ts` — risk scoring algorithm with edge cases
  - `src/analyzers/stalled-work.ts` — stall detection and categorization
  - `src/models/risk.ts` — risk level classification boundaries (25/50/75)
  - `src/models/work-item.ts` — type/status normalization functions
  - `src/utils/date-utils.ts` — date math and sprint calculations
  - `src/generators/follow-up.ts` — template selection and urgency mapping
- **Approach:** Mock external dependencies (API clients, file system, AI service)
- **Target:** >80% line coverage for analyzers, models, and utils

### 1.2 Implement Zod Config Validation
- **File:** `src/config/index.ts` (134 lines)
- **Problem:** Zod is installed (`^3.22.4`) but completely unused. Config validation is ad-hoc pattern matching that warns but doesn't fail.
- **Refactor:**
  - Define Zod schemas for `NotionConfig`, `JiraConfig`, `GitHubConfig`, `AIConfig`, `SlackConfig`
  - Replace manual checks at lines 117-130 with `schema.parse()`
  - Fail fast with clear error messages on invalid configuration
  - Add `.env.example` annotations for each validated field

### 1.3 Validate API Responses
- **Files:** `src/clients/notion.ts`, `src/clients/jira.ts`, `src/clients/github.ts`
- **Problem:** API responses are typed as `any` and parsed optimistically
- **Refactor:**
  - Define Zod schemas for expected API response shapes
  - Validate responses before converting to `WorkItem`
  - Log and skip malformed items instead of crashing

---

## Phase 2: Type Safety & Error Handling (Priority: High)

### 2.1 Eliminate `any` Types
- **Locations:**
  - `src/clients/notion.ts:69` — `parsePageToWorkItem(page: any)`
  - `src/clients/github.ts:122` — `parseIssueToWorkItem(issue: any)`
  - `src/clients/jira.ts` — similar patterns in response parsing
- **Refactor:** Replace with proper interfaces derived from SDK types or Zod-inferred types
- **Benefit:** Catch breaking API changes at compile time

### 2.2 Create Custom Error Types
- **New file:** `src/models/errors.ts`
- **Error hierarchy:**
  ```
  AutopilotError (base)
  ├── ConfigurationError — invalid env/config
  ├── ClientError — API call failures (with source: notion|jira|github)
  ├── AnalysisError — risk scoring/analysis failures
  ├── GenerationError — artifact generation failures
  └── OutputError — notification/export failures
  ```
- **Refactor `src/index.ts` lines 73-106:** Replace generic try-catch blocks that swallow errors with typed error handling. Distinguish between "not configured" (skip) and "configured but broken" (fail).

### 2.3 Add Partial Failure Handling
- **File:** `src/index.ts` — `fetchWorkItems()` method
- **Problem:** Uses `Promise.all` — one source failure kills the entire run
- **Refactor:** Switch to `Promise.allSettled`, collect results from successful sources, log failures, continue with partial data

---

## Phase 3: Extract Constants & Improve Configurability (Priority: High)

### 3.1 Extract Magic Numbers
- **New file:** `src/config/constants.ts`
- **Constants to extract:**
  - Risk score thresholds: `75` (critical), `50` (high), `25` (medium) — from `src/models/risk.ts`
  - Stall thresholds: `3` days stalled, `2` days inactive — from `src/analyzers/stalled-work.ts:93`
  - PR review threshold: `2` days — from analyzers
  - Sprint length: `14` days — from `src/utils/date-utils.ts`
  - Rate limit delay: `500`ms — from `src/outputs/write-back.ts`
  - Notion page size: `100` — from `src/clients/notion.ts`
- **Make configurable:** Allow risk weights and thresholds to be overridden via `.env`

### 3.2 Consolidate Risk Scoring Weights
- **File:** `src/analyzers/risk-scorer.ts` (273 lines)
- **Problem:** Weight multipliers are hardcoded in the scoring method
- **Refactor:** Extract to a `RiskScoringConfig` interface, load from config, allow per-organization tuning

---

## Phase 4: Decouple I/O (Priority: Medium)

### 4.1 Abstract File System Operations
- **New file:** `src/services/storage.ts`
- **Interface:**
  ```typescript
  interface StorageService {
    writeArtifact(artifact: Artifact, content: string): Promise<void>;
    readState(key: string): Promise<string | null>;
    writeState(key: string, data: string): Promise<void>;
  }
  ```
- **Refactor targets:**
  - `src/generators/risk-log.ts` — `.risk-state.json` read/write (lines handling state persistence)
  - `src/generators/sprint-summary.ts` — velocity history persistence
  - `src/outputs/markdown-reporter.ts` — report file writing
- **Benefit:** Enables unit testing without file I/O; prepares for cloud storage backends

### 4.2 Extract AI Service Interface
- **File:** `src/ai/ai-service.ts` (280 lines)
- **Refactor:** Extract an `AIProvider` interface so the service can be mocked in tests and new providers can be added without modifying the service class
- **Interface:**
  ```typescript
  interface AIProvider {
    generateCompletion(system: string, prompt: string): Promise<string>;
  }
  ```

---

## Phase 5: Code Organization & Cleanup (Priority: Medium)

### 5.1 Consolidate Prompt Management
- **File:** `src/ai/prompts.ts` (145 lines)
- **Refactor:** Move prompts to external template files or a structured registry, enabling customization without code changes

### 5.2 Improve State Management in RiskLogGenerator
- **File:** `src/generators/risk-log.ts` (332 lines)
- **Problem:** Manual JSON file read/write with no crash recovery
- **Refactor:**
  - Use the new `StorageService` abstraction
  - Add atomic writes (write to temp, then rename)
  - Add state migration support for schema changes
  - Add state cleanup for stale entries

### 5.3 Add JSDoc to Public APIs
- **Scope:** All exported functions and classes
- **Focus on:** Risk scoring algorithm explanation, client configuration requirements, generator output formats
- **Skip:** Internal/private methods, self-explanatory getters

---

## Phase 6: Performance & Observability (Priority: Low)

### 6.1 Add Metrics Collection
- **New file:** `src/utils/metrics.ts`
- **Track:** API call counts/latency per source, items processed, risks detected, generation time, token usage
- **Output:** Append to run summary; optionally log as structured JSON

### 6.2 Implement Caching Layer
- **New file:** `src/services/cache.ts`
- **Scope:** Cache API responses with TTL to avoid redundant fetches during retries or short intervals
- **Approach:** In-memory LRU cache; optional file-backed cache for longer intervals

### 6.3 Smarter Rate Limiting in WriteBackService
- **File:** `src/outputs/write-back.ts` (239 lines)
- **Problem:** Fixed 500ms delay between all writes regardless of target
- **Refactor:** Per-source rate limiters with token bucket or sliding window

---

## Execution Order & Dependencies

```
Phase 1 (Foundation)
  ├── 1.1 Tests ←── can start immediately
  ├── 1.2 Zod Config ←── can start immediately
  └── 1.3 API Validation ←── depends on 1.2 (Zod schemas)

Phase 2 (Type Safety)
  ├── 2.1 Remove `any` ←── can start after 1.3
  ├── 2.2 Custom Errors ←── can start immediately
  └── 2.3 Partial Failure ←── depends on 2.2

Phase 3 (Constants)
  ├── 3.1 Extract Magic Numbers ←── can start immediately
  └── 3.2 Risk Weights Config ←── depends on 3.1

Phase 4 (Decouple I/O)
  ├── 4.1 Storage Service ←── can start after Phase 1 tests exist
  └── 4.2 AI Provider Interface ←── can start after Phase 1 tests exist

Phase 5 (Cleanup)
  ├── 5.1-5.3 ←── can proceed after Phases 1-4

Phase 6 (Performance)
  └── 6.1-6.3 ←── independent, lowest priority
```

---

## Files Changed Per Phase (Estimated)

| Phase | New Files | Modified Files | Estimated LOC Changed |
|-------|-----------|----------------|----------------------|
| 1     | ~10 test files | 3 (config, clients) | ~800 |
| 2     | 1 (errors.ts) | 4 (clients, index) | ~300 |
| 3     | 1 (constants.ts) | 5 (analyzers, models, utils) | ~200 |
| 4     | 2 (storage, ai-provider) | 4 (generators, reporter) | ~350 |
| 5     | 0 | 3 (prompts, risk-log, various) | ~200 |
| 6     | 2 (metrics, cache) | 2 (write-back, index) | ~300 |

---

## Guiding Principles

1. **Each phase must leave the codebase in a working state** — no broken intermediate steps
2. **Tests first** — write tests for existing behavior before refactoring it
3. **Small, reviewable PRs** — one phase (or sub-phase) per PR
4. **No feature changes during refactor** — behavior must remain identical
5. **Validate with demo mode** — run `npx tsx src/index.ts run` after each phase to verify
