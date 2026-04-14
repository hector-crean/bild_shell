/**
 * Production-grade telemetry and logging system
 * Captures all events, commands, errors for debugging and monitoring
 */

export interface TelemetryEvent {
  type: 'command' | 'event' | 'error' | 'reconciliation' | 'performance';
  timestamp: number;
  data: any;
}

class TelemetryService {
  private events: TelemetryEvent[] = [];
  private readonly maxEvents = 1000; // Circular buffer
  private enabled = true;

  log(type: TelemetryEvent['type'], data: any): void {
    if (!this.enabled) return;

    const event: TelemetryEvent = {
      type,
      timestamp: Date.now(),
      data,
    };

    this.events.push(event);

    // Circular buffer: remove oldest if exceeds max
    if (this.events.length > this.maxEvents) {
      this.events.shift();
    }

    // Log to console in development
    if (import.meta.env.DEV) {
      this.logToConsole(event);
    }

    // In production, send to analytics service
    // e.g., Sentry, LogRocket, custom analytics
  }

  private logToConsole(event: TelemetryEvent): void {
    const styles = {
      command: 'color: #3b82f6; font-weight: bold',
      event: 'color: #10b981; font-weight: bold',
      error: 'color: #ef4444; font-weight: bold',
      reconciliation: 'color: #f59e0b; font-weight: bold',
      performance: 'color: #8b5cf6; font-weight: bold',
    };

    console.log(
      `%c[${event.type.toUpperCase()}]`,
      styles[event.type],
      new Date(event.timestamp).toISOString(),
      event.data
    );
  }

  getEvents(filter?: TelemetryEvent['type']): TelemetryEvent[] {
    if (!filter) return [...this.events];
    return this.events.filter((e) => e.type === filter);
  }

  getRecentErrors(count: number = 10): TelemetryEvent[] {
    return this.events
      .filter((e) => e.type === 'error')
      .slice(-count);
  }

  clear(): void {
    this.events = [];
  }

  disable(): void {
    this.enabled = false;
  }

  enable(): void {
    this.enabled = true;
  }

  // Export for debugging
  export(): string {
    return JSON.stringify(this.events, null, 2);
  }

  // Performance monitoring
  measurePerformance<T>(label: string, fn: () => T): T {
    const start = performance.now();
    try {
      const result = fn();
      const duration = performance.now() - start;
      this.log('performance', { label, duration });
      return result;
    } catch (error) {
      const duration = performance.now() - start;
      this.log('error', { label, duration, error });
      throw error;
    }
  }
}

export const telemetry = new TelemetryService();

// Expose to window for debugging
if (typeof window !== 'undefined') {
  (window as any).__BEVY_TELEMETRY__ = telemetry;
}
