# AI Project Autopilot Agent

> 🤖 An agentic automation system that monitors Notion, Jira, and GitHub to detect stalled work, surface delivery risks, and generate PM-ready artifacts.

![Node.js](https://img.shields.io/badge/Node.js-20+-green)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)
![License](https://img.shields.io/badge/License-MIT-yellow)

## Features

### 🔍 **Multi-Source Monitoring**
- **Notion**: Track tasks and projects from Notion databases
- **Jira**: Monitor issues, sprints, and blockers from Jira Cloud
- **GitHub**: Watch pull requests and issues for staleness

### 🚨 **Intelligent Risk Detection**
- Stalled work detection (configurable thresholds)
- PR review bottleneck identification
- Blocked item tracking
- Deadline risk assessment
- Risk scoring (0-100) with automatic categorization

### 📊 **AI-Powered Artifact Generation**
- **Follow-up Messages**: AI-generated, context-aware nudges for stalled items
- **Risk Log Updates**: Structured risk documentation for PM tracking
- **Sprint Summaries**: End-of-sprint digest with key metrics and narrative
- **Escalation Recommendations**: When to involve leadership

### 📬 **Multi-Channel Notifications**
- **Slack**: Rich Block Kit messages for daily digests and alerts
- **Markdown Reports**: Exportable reports for Confluence/Notion
- **Write-back**: Add comments/labels back to source tools

## Quick Start

### Prerequisites
- Node.js 20+
- npm or yarn
- API credentials for the tools you want to monitor

### Installation

```bash
# Clone the repository
cd project-autopilot

# Install dependencies
npm install

# Copy and configure environment variables
cp .env.example .env
# Edit .env with your API credentials
```

### Configuration

Edit `.env` with your API credentials:

```env
# Required: At least one data source
NOTION_API_KEY=secret_xxx
NOTION_DATABASE_ID=xxx

JIRA_HOST=yourcompany.atlassian.net
JIRA_EMAIL=you@company.com
JIRA_API_TOKEN=xxx
JIRA_PROJECT_KEY=PROJ

GITHUB_TOKEN=ghp_xxx
GITHUB_OWNER=your-org
GITHUB_REPO=your-repo

# Optional: AI Features (recommended)
AI_PROVIDER=openai
AI_API_KEY=sk-xxx
AI_ENABLED=true

# Optional: Slack Notifications
SLACK_BOT_TOKEN=xoxb-xxx
SLACK_CHANNEL=C0123456789
SLACK_ENABLED=true
```

### Usage

```bash
# Run analysis once
npm run dev              # or: npm run dev:run

# Start scheduled monitoring
npm run dev:schedule     # Runs on cron schedule

# Test connections
npm run dev:test         # Verify API connections

# Build for production
npm run build
npm start
```

## Output Examples

### Daily Risk Report
```
📊 Daily Project Health Report
Generated: January 20, 2026

| Risk Level | Count |
|------------|-------|
| 🔴 Critical | 2 |
| 🟠 High | 5 |
| 🟡 Medium | 8 |
| 🟢 Low | 15 |
```

### AI-Generated Follow-up
> "Hi Sarah, checking in on 'Implement OAuth flow'. It's been 4 days since the last update. Are there any blockers I can help with?"

### Slack Daily Digest
![Slack Digest](docs/slack-digest-example.png)

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Scheduler (node-cron)                     │
└────────────────────────────┬────────────────────────────────┘
                             │
    ┌────────────────────────┼────────────────────────┐
    │                        │                        │
    ▼                        ▼                        ▼
┌─────────┐            ┌─────────┐            ┌─────────┐
│ Notion  │            │  Jira   │            │ GitHub  │
│ Client  │            │ Client  │            │ Client  │
└────┬────┘            └────┬────┘            └────┬────┘
     │                      │                      │
     └──────────────────────┼──────────────────────┘
                            │
                            ▼
              ┌─────────────────────────┐
              │   Unified Work Items    │
              └───────────┬─────────────┘
                          │
         ┌────────────────┼────────────────┐
         │                │                │
         ▼                ▼                ▼
    ┌─────────┐     ┌──────────┐     ┌─────────┐
    │ Stalled │     │   Risk   │     │   AI    │
    │Detector │     │  Scorer  │     │Provider │
    └────┬────┘     └────┬─────┘     └────┬────┘
         │               │                │
         └───────────────┼────────────────┘
                         │
          ┌──────────────┼──────────────┐
          │              │              │
          ▼              ▼              ▼
     ┌─────────┐   ┌─────────┐   ┌───────────┐
     │  Slack  │   │Markdown │   │ Write-back│
     │Notifier │   │Reporter │   │  Service  │
     └─────────┘   └─────────┘   └───────────┘
```

## Configuration Options

| Variable | Description | Default |
|----------|-------------|---------|
| `MONITOR_CRON` | Cron schedule for monitoring | `0 */6 * * *` |
| `STALLED_THRESHOLD_DAYS` | Days without update to flag as stalled | `3` |
| `PR_REVIEW_STALE_DAYS` | Days for PR to be "stale" | `2` |
| `AI_PROVIDER` | LLM provider (`openai` or `anthropic`) | `openai` |
| `AI_ENABLED` | Enable AI features | `true` |
| `SLACK_ENABLED` | Enable Slack notifications | `false` |
| `WRITE_BACK_ENABLED` | Write comments back to tools | `false` |
| `OUTPUT_DIR` | Directory for generated reports | `./output` |

## API Credentials Setup

### Notion
1. Go to [Notion Integrations](https://www.notion.so/my-integrations)
2. Create a new integration
3. Copy the "Internal Integration Token"
4. Share your database with the integration

### Jira
1. Go to [Atlassian API Tokens](https://id.atlassian.com/manage-profile/security/api-tokens)
2. Create a new API token
3. Use your email + token for authentication

### GitHub
1. Go to [GitHub Personal Access Tokens](https://github.com/settings/tokens)
2. Generate a new token with `repo` and `read:org` scopes

### OpenAI
1. Go to [OpenAI API Keys](https://platform.openai.com/api-keys)
2. Create a new API key

### Slack
1. Go to [Slack Apps](https://api.slack.com/apps)
2. Create a new app or use existing
3. Add OAuth scopes: `chat:write`, `users:read`, `users:read.email`
4. Install to workspace and copy Bot Token

## Development

```bash
# Run tests
npm test

# Watch mode
npm run test:watch

# Lint
npm run lint

# Format
npm run format
```

## Project Structure

```
project-autopilot/
├── src/
│   ├── index.ts              # Main entry point & CLI
│   ├── config/               # Environment configuration
│   ├── clients/              # API clients (Notion, Jira, GitHub)
│   ├── analyzers/            # Stalled work & risk detection
│   ├── generators/           # Artifact generators
│   ├── ai/                   # AI provider abstraction
│   ├── outputs/              # Slack, Markdown, Write-back
│   ├── models/               # Data models
│   └── utils/                # Utilities (logger, dates)
├── output/                   # Generated artifacts
├── .env.example              # Configuration template
└── package.json
```

## License

MIT
