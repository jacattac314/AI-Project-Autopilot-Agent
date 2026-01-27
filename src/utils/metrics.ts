/**
 * Metrics collection utility
 * Tracks API call counts, processing times, and other observability data
 */

export interface MetricEntry {
    name: string;
    value: number;
    timestamp: Date;
    tags?: Record<string, string>;
}

export class MetricsCollector {
    private entries: MetricEntry[] = [];
    private timers: Map<string, number> = new Map();

    /** Record a numeric metric */
    record(name: string, value: number, tags?: Record<string, string>): void {
        this.entries.push({
            name,
            value,
            timestamp: new Date(),
            tags,
        });
    }

    /** Increment a counter */
    increment(name: string, tags?: Record<string, string>): void {
        this.record(name, 1, tags);
    }

    /** Start a timer */
    startTimer(name: string): void {
        this.timers.set(name, Date.now());
    }

    /** Stop a timer and record the duration in ms */
    stopTimer(name: string, tags?: Record<string, string>): number {
        const start = this.timers.get(name);
        if (!start) return 0;

        const duration = Date.now() - start;
        this.timers.delete(name);
        this.record(`${name}_duration_ms`, duration, tags);
        return duration;
    }

    /** Get all recorded entries */
    getEntries(): MetricEntry[] {
        return [...this.entries];
    }

    /** Get summary statistics */
    getSummary(): Record<string, { count: number; total: number; avg: number }> {
        const summary: Record<string, { count: number; total: number; avg: number }> = {};

        for (const entry of this.entries) {
            if (!summary[entry.name]) {
                summary[entry.name] = { count: 0, total: 0, avg: 0 };
            }
            summary[entry.name].count++;
            summary[entry.name].total += entry.value;
        }

        for (const [name, stats] of Object.entries(summary)) {
            stats.avg = stats.count > 0 ? Math.round(stats.total / stats.count) : 0;
        }

        return summary;
    }

    /** Reset all metrics */
    reset(): void {
        this.entries = [];
        this.timers.clear();
    }
}

/** Singleton metrics collector */
export const metrics = new MetricsCollector();
