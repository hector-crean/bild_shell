/**
 * Production-grade Event Bus using CustomEvents
 * Treats React ↔ Bevy boundary as a network boundary with proper error handling
 */
import type { BevyEvent, BevyCommand } from './bevy-types';
import { BevyEventSchema, BevyCommandSchema } from './bevy-types';
import { telemetry } from './telemetry';

type EventCallback<T> = (event: T) => void;

interface PendingCommand {
  command: BevyCommand;
  timestamp: number;
  retries: number;
}

const EVENT_PREFIX = 'bevy:' as const;
const MAX_RETRIES = 3;
const RETRY_DELAY = 1000; // ms
const COMMAND_TIMEOUT = 5000; // ms

class EventBus {
  private eventListeners = new Map<string, Set<EventCallback<any>>>();
  private commandQueue: PendingCommand[] = [];
  private pendingCommands = new Map<string, PendingCommand>();
  private isReady = false;
  private commandTimeouts = new Map<string, ReturnType<typeof setTimeout>>();

  constructor() {
    // Listen for Bevy events via CustomEvents
    this.setupEventListeners();
  }

  /**
   * Setup DOM CustomEvent listeners for all Bevy events
   */
  private setupEventListeners(): void {
    if (typeof window === 'undefined') return;

    // Single handler for all Bevy events
    window.addEventListener(
      `${EVENT_PREFIX}event`,
      ((event: CustomEvent<unknown>) => {
        this.handleBevyEvent(event.detail);
      }) as EventListener
    );
  }

  /**
   * Handle incoming Bevy event with validation and telemetry
   */
  private handleBevyEvent(data: unknown): void {
    try {
      // Runtime validation using Zod
      const validated = telemetry.measurePerformance('validate-event', () =>
        BevyEventSchema.parse(data)
      );

      telemetry.log('event', validated);

      // Handle special events
      if (validated.type === 'CommandRejected') {
        this.handleCommandRejection(validated);
        return;
      }

      if (validated.type === 'FullStateSync') {
        telemetry.log('reconciliation', {
          message: 'Full state sync received',
          state: validated.payload,
        });
      }

      // Clear command timeout if this is a response
      this.clearCommandTimeout(validated);

      // Notify listeners
      const listeners = this.eventListeners.get(validated.type);
      if (listeners) {
        listeners.forEach((callback) => {
          try {
            callback(validated);
          } catch (error) {
            telemetry.log('error', {
              message: 'Event listener error',
              eventType: validated.type,
              error,
            });
          }
        });
      }
    } catch (error) {
      telemetry.log('error', {
        message: 'Invalid event from Bevy',
        data,
        error: error instanceof Error ? error.message : String(error),
      });

      // Trigger reconciliation on validation failure
      this.requestFullSync('event-validation-failed');
    }
  }

  /**
   * Handle command rejection from Bevy
   */
  private handleCommandRejection(event: Extract<BevyEvent, { type: 'CommandRejected' }>): void {
    const { commandId, commandType, reason } = event.payload;

    telemetry.log('error', {
      message: 'Command rejected by Bevy',
      commandId,
      commandType,
      reason,
    });

    // Remove from pending
    this.pendingCommands.delete(commandId);
    this.clearCommandTimeout(event);

    // Notify listeners
    const listeners = this.eventListeners.get('CommandRejected');
    if (listeners) {
      listeners.forEach((cb) => cb(event));
    }
  }

  /**
   * Clear timeout for a command if event is a response
   */
  private clearCommandTimeout(_event: BevyEvent): void {
    // In production, you'd have command IDs to match responses
    // For now, clear oldest pending command timeout
    if (this.pendingCommands.size > 0) {
      const [firstId] = this.pendingCommands.keys();
      const timeout = this.commandTimeouts.get(firstId);
      if (timeout) {
        clearTimeout(timeout);
        this.commandTimeouts.delete(firstId);
        this.pendingCommands.delete(firstId);
      }
    }
  }

  /**
   * Subscribe to events from Bevy
   */
  onEvent<T extends BevyEvent['type']>(
    eventType: T,
    callback: EventCallback<Extract<BevyEvent, { type: T }>>
  ): () => void {
    if (!this.eventListeners.has(eventType)) {
      this.eventListeners.set(eventType, new Set());
    }
    this.eventListeners.get(eventType)!.add(callback);

    // Return unsubscribe function
    return () => {
      this.eventListeners.get(eventType)?.delete(callback);
    };
  }

  /**
   * Send command to Bevy with validation, queueing, and retry logic
   */
  sendCommand(command: Omit<BevyCommand, 'id'>): void {
    // Generate unique ID for tracking
    const commandWithId = {
      ...command,
      id: `${command.type}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
    } as BevyCommand;

    // Client-side validation (defense in depth)
    try {
      const validated = BevyCommandSchema.parse(commandWithId);

      if (!this.isReady) {
        telemetry.log('command', {
          message: 'Command queued (Bevy not ready)',
          command: validated,
        });

        this.commandQueue.push({
          command: validated,
          timestamp: Date.now(),
          retries: 0,
        });
        return;
      }

      this.dispatchCommand(validated);
    } catch (error) {
      telemetry.log('error', {
        message: 'Invalid command (failed client validation)',
        command: commandWithId,
        error: error instanceof Error ? error.message : String(error),
      });

      // Notify UI of validation error
      this.emitLocalError('Invalid command format');
    }
  }

  /**
   * Dispatch command via CustomEvent
   */
  private dispatchCommand(command: BevyCommand): void {
    telemetry.log('command', command);

    // Track as pending
    this.pendingCommands.set(command.id, {
      command,
      timestamp: Date.now(),
      retries: 0,
    });

    // Set timeout to detect dropped commands
    const timeout = setTimeout(() => {
      this.handleCommandTimeout(command.id);
    }, COMMAND_TIMEOUT);

    this.commandTimeouts.set(command.id, timeout);

    // Dispatch via CustomEvent
    const event = new CustomEvent(`${EVENT_PREFIX}command`, {
      detail: command,
    });

    window.dispatchEvent(event);
  }

  /**
   * Handle command timeout (no response from Bevy)
   */
  private handleCommandTimeout(commandId: string): void {
    const pending = this.pendingCommands.get(commandId);
    if (!pending) return;

    telemetry.log('error', {
      message: 'Command timeout',
      commandId,
      commandType: pending.command.type,
      retries: pending.retries,
    });

    // Retry logic
    if (pending.retries < MAX_RETRIES) {
      pending.retries++;
      this.pendingCommands.set(commandId, pending);

      setTimeout(() => {
        telemetry.log('command', {
          message: 'Retrying command',
          commandId,
          retry: pending.retries,
        });
        this.dispatchCommand(pending.command);
      }, RETRY_DELAY * pending.retries);
    } else {
      // Max retries exceeded - trigger reconciliation
      this.pendingCommands.delete(commandId);
      this.requestFullSync('command-timeout');
    }
  }

  /**
   * Request full state synchronization from Bevy
   */
  requestFullSync(reason: string): void {
    telemetry.log('reconciliation', {
      message: 'Requesting full state sync',
      reason,
    });

    const command: BevyCommand = {
      type: 'RequestFullSync',
      id: `sync-${Date.now()}`,
      payload: {},
    };

    // Bypass queue and send immediately
    const event = new CustomEvent(`${EVENT_PREFIX}command`, {
      detail: command,
    });

    window.dispatchEvent(event);
  }

  /**
   * Emit local error (not from Bevy)
   */
  private emitLocalError(message: string): void {
    const errorEvent: Extract<BevyEvent, { type: 'Error' }> = {
      type: 'Error',
      payload: {
        message,
        timestamp: Date.now(),
      },
    };

    const listeners = this.eventListeners.get('Error');
    if (listeners) {
      listeners.forEach((cb) => cb(errorEvent));
    }
  }

  /**
   * Mark Bevy as ready and process queued commands
   */
  markReady(): void {
    this.isReady = true;
    telemetry.log('event', {
      message: 'Bevy ready, processing queued commands',
      queueLength: this.commandQueue.length,
    });

    // Process queued commands
    const queue = [...this.commandQueue];
    this.commandQueue = [];

    queue.forEach((pending) => {
      this.dispatchCommand(pending.command);
    });
  }

  /**
   * Get pending commands (for debugging)
   */
  getPendingCommands(): PendingCommand[] {
    return Array.from(this.pendingCommands.values());
  }

  /**
   * Clear all state (for testing)
   */
  reset(): void {
    this.isReady = false;
    this.commandQueue = [];
    this.pendingCommands.clear();
    this.commandTimeouts.forEach((timeout) => clearTimeout(timeout));
    this.commandTimeouts.clear();
  }
}

export const eventBus = new EventBus();

// Expose to window for debugging
if (typeof window !== 'undefined') {
  (window as any).__BEVY_EVENT_BUS__ = eventBus;
}
