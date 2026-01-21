/**
 * AI Project Autopilot Agent
 * 
 * Main entry point - orchestrates data fetching, analysis, and artifact generation
 */

import cron from 'node-cron';
import { loadConfig, Config, validateConfig } from './config';
import { NotionClient } from './clients/notion';
import { JiraClient } from './clients/jira';
import { GitHubClient } from './clients/github';
import { WorkItem } from './models/work-item';
import { StalledWorkAnalyzer } from './analyzers/stalled-work';
import { RiskScorer } from './analyzers/risk-scorer';
import { FollowUpGenerator } from './generators/follow-up';
import { RiskLogGenerator } from './generators/risk-log';
import { SprintSummaryGenerator } from './generators/sprint-summary';
import { logger } from './utils/logger';
import { generateSampleWorkItems, generateSampleRisks, isDemoMode } from './utils/demo-data';

class ProjectAutopilot {
    private config: Config;

    // Clients
    private notionClient?: NotionClient;
    private jiraClient?: JiraClient;
    private githubClient?: GitHubClient;

    // Analyzers
    private stalledWorkAnalyzer: StalledWorkAnalyzer;
    private riskScorer: RiskScorer;

    // Generators
    private followUpGenerator: FollowUpGenerator;
    private riskLogGenerator: RiskLogGenerator;
    private sprintSummaryGenerator: SprintSummaryGenerator;

    constructor() {
        this.config = loadConfig();
        validateConfig(this.config);

        // Initialize clients (conditionally based on config)
        this.initializeClients();

        // Initialize analyzers
        this.stalledWorkAnalyzer = new StalledWorkAnalyzer({
            stalledThresholdDays: this.config.monitoring.stalledThresholdDays,
            prReviewStaleDays: this.config.monitoring.prReviewStaleDays,
        });

        this.riskScorer = new RiskScorer({
            stalledThresholdDays: this.config.monitoring.stalledThresholdDays,
        });

        // Initialize generators
        this.followUpGenerator = new FollowUpGenerator({
            outputDir: this.config.output.directory,
        });

        this.riskLogGenerator = new RiskLogGenerator({
            outputDir: this.config.output.directory,
        });

        this.sprintSummaryGenerator = new SprintSummaryGenerator({
            outputDir: this.config.output.directory,
            sprintLengthDays: 14, // Default 2-week sprints
        });
    }

    /**
     * Initialize API clients based on available configuration
     */
    private initializeClients(): void {
        try {
            this.notionClient = new NotionClient({
                apiKey: this.config.notion.apiKey,
                databaseId: this.config.notion.databaseId,
            });
            logger.info('Notion client initialized');
        } catch (error) {
            logger.warn('Notion client not configured - skipping');
        }

        try {
            this.jiraClient = new JiraClient({
                host: this.config.jira.host,
                email: this.config.jira.email,
                apiToken: this.config.jira.apiToken,
                projectKey: this.config.jira.projectKey,
            });
            logger.info('Jira client initialized');
        } catch (error) {
            logger.warn('Jira client not configured - skipping');
        }

        try {
            this.githubClient = new GitHubClient({
                token: this.config.github.token,
                owner: this.config.github.owner,
                repo: this.config.github.repo,
            });
            logger.info('GitHub client initialized');
        } catch (error) {
            logger.warn('GitHub client not configured - skipping');
        }
    }

    /**
     * Fetch work items from all configured sources
     */
    async fetchAllWorkItems(): Promise<WorkItem[]> {
        logger.info('Fetching work items from all sources...');

        const allItems: WorkItem[] = [];
        const fetchPromises: Promise<void>[] = [];

        if (this.notionClient) {
            fetchPromises.push(
                this.notionClient.fetchWorkItems()
                    .then(items => {
                        allItems.push(...items);
                        logger.info(`Fetched ${items.length} items from Notion`);
                    })
                    .catch(error => {
                        logger.error('Failed to fetch from Notion:', error);
                    })
            );
        }

        if (this.jiraClient) {
            fetchPromises.push(
                this.jiraClient.fetchWorkItems()
                    .then(items => {
                        allItems.push(...items);
                        logger.info(`Fetched ${items.length} items from Jira`);
                    })
                    .catch(error => {
                        logger.error('Failed to fetch from Jira:', error);
                    })
            );
        }

        if (this.githubClient) {
            fetchPromises.push(
                this.githubClient.fetchWorkItems()
                    .then(items => {
                        allItems.push(...items);
                        logger.info(`Fetched ${items.length} items from GitHub`);
                    })
                    .catch(error => {
                        logger.error('Failed to fetch from GitHub:', error);
                    })
            );
        }

        await Promise.all(fetchPromises);

        logger.info(`Total work items fetched: ${allItems.length}`);
        return allItems;
    }

    /**
     * Run the full analysis and artifact generation pipeline
     */
    async run(): Promise<void> {
        logger.info('='.repeat(60));
        logger.info('🚀 Starting Project Autopilot Analysis');
        logger.info('='.repeat(60));

        try {
            // Step 1: Fetch all work items (or use demo data)
            let workItems: WorkItem[];

            if (isDemoMode()) {
                logger.info('📋 Running in DEMO MODE with sample data');
                logger.info('   (Configure API credentials in .env for real data)');
                workItems = generateSampleWorkItems();
                logger.info(`Generated ${workItems.length} sample work items`);
            } else {
                workItems = await this.fetchAllWorkItems();
            }

            if (workItems.length === 0) {
                logger.warn('No work items found. Check your API configurations.');
                return;
            }

            // Step 2: Analyze for stalled work
            const stalledItems = this.stalledWorkAnalyzer.analyze(workItems);

            // Step 3: Score all risks
            const risks = this.riskScorer.scoreAll(workItems);
            const riskSummary = this.riskScorer.summarize(risks);

            logger.info(`Risk Summary: ${riskSummary.totalRisks} risks identified`);
            logger.info(`  - Critical: ${riskSummary.byLevel.critical}`);
            logger.info(`  - High: ${riskSummary.byLevel.high}`);
            logger.info(`  - Medium: ${riskSummary.byLevel.medium}`);
            logger.info(`  - Low: ${riskSummary.byLevel.low}`);

            // Step 4: Generate artifacts
            logger.info('Generating artifacts...');

            // Follow-ups
            const followUpArtifact = this.followUpGenerator.generate(risks);
            await this.followUpGenerator.save(followUpArtifact);

            // Risk log
            const riskLogArtifact = this.riskLogGenerator.generate(risks);
            await this.riskLogGenerator.save(riskLogArtifact);

            // Sprint summary
            const sprintSummaryArtifact = this.sprintSummaryGenerator.generate(workItems, risks);
            await this.sprintSummaryGenerator.save(sprintSummaryArtifact);

            logger.info('='.repeat(60));
            logger.info('✅ Analysis complete! Artifacts generated:');
            logger.info(`   📬 ${followUpArtifact.filepath}`);
            logger.info(`   📊 ${riskLogArtifact.filepath}`);
            logger.info(`   📈 ${sprintSummaryArtifact.filepath}`);
            logger.info('='.repeat(60));

        } catch (error) {
            logger.error('Analysis failed:', error);
            throw error;
        }
    }

    /**
     * Test connections to all configured services
     */
    async testConnections(): Promise<void> {
        logger.info('Testing connections...');

        if (this.notionClient) {
            const notionOk = await this.notionClient.testConnection();
            logger.info(`Notion: ${notionOk ? '✅ Connected' : '❌ Failed'}`);
        }

        if (this.jiraClient) {
            const jiraOk = await this.jiraClient.testConnection();
            logger.info(`Jira: ${jiraOk ? '✅ Connected' : '❌ Failed'}`);
        }

        if (this.githubClient) {
            const githubOk = await this.githubClient.testConnection();
            logger.info(`GitHub: ${githubOk ? '✅ Connected' : '❌ Failed'}`);
        }
    }

    /**
     * Start the scheduled monitoring
     */
    startScheduled(): void {
        logger.info(`Starting scheduled monitoring: ${this.config.monitoring.cronSchedule}`);

        // Run immediately on start
        this.run().catch(error => {
            logger.error('Initial run failed:', error);
        });

        // Schedule recurring runs
        cron.schedule(this.config.monitoring.cronSchedule, () => {
            logger.info('Scheduled run triggered');
            this.run().catch(error => {
                logger.error('Scheduled run failed:', error);
            });
        });

        logger.info('Autopilot is running. Press Ctrl+C to stop.');
    }
}

// CLI handling
async function main(): Promise<void> {
    const args = process.argv.slice(2);
    const command = args[0] || 'run';

    const autopilot = new ProjectAutopilot();

    switch (command) {
        case 'run':
            await autopilot.run();
            break;

        case 'start':
        case 'schedule':
            autopilot.startScheduled();
            break;

        case 'test':
            await autopilot.testConnections();
            break;

        default:
            console.log(`
AI Project Autopilot Agent
==========================

Usage: npm run dev [command]

Commands:
  run       Run analysis once and generate artifacts (default)
  start     Start scheduled monitoring (runs on cron schedule)
  test      Test connections to all configured services

Configuration:
  Copy .env.example to .env and configure your API credentials.
      `);
    }
}

// Run
main().catch(error => {
    logger.error('Fatal error:', error);
    process.exit(1);
});
