/**
 * Production-grade Bevy Bridge using CustomEvents
 * Treats React ↔ Bevy as a network boundary with mock mode for development
 */
import { eventBus } from './event-bus';
import { BevyMode, type BevyCommand, type BevyEvent } from './bevy-types';
import { telemetry } from './telemetry';
import { canTransition } from './state-machine';

const EVENT_PREFIX = 'bevy:' as const;

/**
 * Mock Bevy state for development (since Bevy WASM doesn't exist yet)
 * Simulates all Bevy behavior with realistic latency and validation
 */
class MockBevyState {
  private mode: BevyMode = BevyMode.Select;
  private selectedEntities: string[] = [];
  private clipboard: string[] = [];
  private historyStack: Array<{ mode: BevyMode; entities: string[] }> = [];
  private historyIndex = -1;
  private zoomLevel = 1.0;

  constructor() {
    // Initialize history with default state
    this.pushHistory();
  }

  /**
   * Process command with validation and rejection handling
   */
  processCommand(command: BevyCommand): void {
    telemetry.log('command', {
      message: 'Mock Bevy processing command',
      commandId: command.id,
      commandType: command.type,
    });

    try {
      switch (command.type) {
        case 'SetMode':
          this.setMode(command);
          break;
        case 'Undo':
          this.undo(command);
          break;
        case 'Redo':
          this.redo(command);
          break;
        case 'Copy':
          this.copy(command);
          break;
        case 'Paste':
          this.paste(command);
          break;
        case 'DeleteSelection':
          this.deleteSelection(command);
          break;
        case 'ZoomIn':
          this.zoomIn(command);
          break;
        case 'ZoomOut':
          this.zoomOut(command);
          break;
        case 'ZoomToFit':
          this.zoomToFit(command);
          break;
        case 'RequestFullSync':
          this.handleFullSync(command);
          break;
        default:
          this.rejectCommand(command, 'Unknown command type');
      }
    } catch (error) {
      this.rejectCommand(
        command,
        error instanceof Error ? error.message : 'Unknown error'
      );
    }
  }

  private setMode(command: Extract<BevyCommand, { type: 'SetMode' }>): void {
    const newMode = command.payload.mode;

    // Validate state transition
    if (!canTransition(this.mode, newMode)) {
      this.rejectCommand(
        command,
        `Invalid state transition: ${this.mode} → ${newMode}`
      );
      return;
    }

    const oldMode = this.mode;
    this.mode = newMode;
    this.pushHistory();

    // Simulate async processing with realistic latency
    setTimeout(() => {
      this.emitEvent({
        type: 'ModeChanged',
        payload: {
          from: oldMode,
          to: newMode,
          timestamp: Date.now(),
        },
      });
    }, 30 + Math.random() * 20); // 30-50ms latency
  }

  private pushHistory(): void {
    // Remove any history after current index (branching timeline)
    this.historyStack = this.historyStack.slice(0, this.historyIndex + 1);

    // Add new state
    this.historyStack.push({
      mode: this.mode,
      entities: [...this.selectedEntities],
    });

    this.historyIndex++;
    this.emitHistoryChanged();
  }

  private undo(command: BevyCommand): void {
    if (this.historyIndex <= 0) {
      this.rejectCommand(command, 'Nothing to undo');
      return;
    }

    this.historyIndex--;
    const state = this.historyStack[this.historyIndex];
    this.mode = state.mode;
    this.selectedEntities = [...state.entities];

    setTimeout(() => {
      this.emitEvent({
        type: 'ModeChanged',
        payload: {
          from: this.mode,
          to: this.mode,
          timestamp: Date.now(),
        },
      });
      this.emitEvent({
        type: 'SelectionChanged',
        payload: {
          entityIds: this.selectedEntities,
          timestamp: Date.now(),
        },
      });
      this.emitHistoryChanged();
    }, 30);
  }

  private redo(command: BevyCommand): void {
    if (this.historyIndex >= this.historyStack.length - 1) {
      this.rejectCommand(command, 'Nothing to redo');
      return;
    }

    this.historyIndex++;
    const state = this.historyStack[this.historyIndex];
    this.mode = state.mode;
    this.selectedEntities = [...state.entities];

    setTimeout(() => {
      this.emitEvent({
        type: 'ModeChanged',
        payload: {
          from: this.mode,
          to: this.mode,
          timestamp: Date.now(),
        },
      });
      this.emitEvent({
        type: 'SelectionChanged',
        payload: {
          entityIds: this.selectedEntities,
          timestamp: Date.now(),
        },
      });
      this.emitHistoryChanged();
    }, 30);
  }

  private copy(command: BevyCommand): void {
    if (this.selectedEntities.length === 0) {
      this.rejectCommand(command, 'No entities selected');
      return;
    }

    this.clipboard = [...this.selectedEntities];

    setTimeout(() => {
      this.emitEvent({
        type: 'ClipboardChanged',
        payload: {
          hasContent: true,
          timestamp: Date.now(),
        },
      });
    }, 20);
  }

  private paste(command: BevyCommand): void {
    if (this.clipboard.length === 0) {
      this.rejectCommand(command, 'Clipboard is empty');
      return;
    }

    // Simulate creating new entities from clipboard
    const newEntities = this.clipboard.map(
      (id) => `${id}-copy-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`
    );
    this.selectedEntities = newEntities;
    this.pushHistory();

    setTimeout(() => {
      this.emitEvent({
        type: 'SelectionChanged',
        payload: {
          entityIds: this.selectedEntities,
          timestamp: Date.now(),
        },
      });
    }, 40);
  }

  private deleteSelection(command: BevyCommand): void {
    if (this.selectedEntities.length === 0) {
      this.rejectCommand(command, 'No entities selected');
      return;
    }

    this.selectedEntities = [];
    this.pushHistory();

    setTimeout(() => {
      this.emitEvent({
        type: 'SelectionChanged',
        payload: {
          entityIds: [],
          timestamp: Date.now(),
        },
      });
    }, 30);
  }

  private zoomIn(_command: BevyCommand): void {
    this.zoomLevel = Math.min(this.zoomLevel * 1.2, 10);

    setTimeout(() => {
      this.emitEvent({
        type: 'ViewportChanged',
        payload: {
          zoomLevel: this.zoomLevel,
          timestamp: Date.now(),
        },
      });
    }, 20);
  }

  private zoomOut(_command: BevyCommand): void {
    this.zoomLevel = Math.max(this.zoomLevel / 1.2, 0.1);

    setTimeout(() => {
      this.emitEvent({
        type: 'ViewportChanged',
        payload: {
          zoomLevel: this.zoomLevel,
          timestamp: Date.now(),
        },
      });
    }, 20);
  }

  private zoomToFit(_command: BevyCommand): void {
    this.zoomLevel = 1.0;

    setTimeout(() => {
      this.emitEvent({
        type: 'ViewportChanged',
        payload: {
          zoomLevel: 1.0,
          timestamp: Date.now(),
        },
      });
    }, 20);
  }

  private handleFullSync(_command: BevyCommand): void {
    telemetry.log('reconciliation', {
      message: 'Full sync requested, sending complete state',
    });

    setTimeout(() => {
      this.emitEvent({
        type: 'FullStateSync',
        payload: {
          mode: this.mode,
          selectedEntities: this.selectedEntities,
          canUndo: this.historyIndex > 0,
          canRedo: this.historyIndex < this.historyStack.length - 1,
          hasClipboard: this.clipboard.length > 0,
          zoomLevel: this.zoomLevel,
          timestamp: Date.now(),
        },
      });
    }, 50);
  }

  private emitHistoryChanged(): void {
    this.emitEvent({
      type: 'HistoryChanged',
      payload: {
        canUndo: this.historyIndex > 0,
        canRedo: this.historyIndex < this.historyStack.length - 1,
        timestamp: Date.now(),
      },
    });
  }

  private rejectCommand(command: BevyCommand, reason: string): void {
    telemetry.log('error', {
      message: 'Command rejected',
      commandId: command.id,
      commandType: command.type,
      reason,
    });

    this.emitEvent({
      type: 'CommandRejected',
      payload: {
        commandId: command.id,
        commandType: command.type,
        reason,
        timestamp: Date.now(),
      },
    });
  }

  private emitEvent(event: BevyEvent): void {
    // Dispatch via CustomEvent
    const customEvent = new CustomEvent(`${EVENT_PREFIX}event`, {
      detail: event,
    });
    window.dispatchEvent(customEvent);
  }

  /**
   * Simulate clicking on canvas to select entities
   */
  simulateSelection(entityIds: string[]): void {
    this.selectedEntities = entityIds;
    this.pushHistory();

    this.emitEvent({
      type: 'SelectionChanged',
      payload: {
        entityIds,
        timestamp: Date.now(),
      },
    });
  }

  /**
   * Get current state (for debugging)
   */
  getState() {
    return {
      mode: this.mode,
      selectedEntities: this.selectedEntities,
      clipboard: this.clipboard,
      historyIndex: this.historyIndex,
      historyLength: this.historyStack.length,
      zoomLevel: this.zoomLevel,
    };
  }
}

/**
 * Main Bevy Bridge class
 */
export class BevyBridge {
  private wasmModule: any = null;
  private canvas: HTMLCanvasElement | null = null;
  private mockState: MockBevyState | null = null;
  private useMock = true; // Set to false when WASM is available
  private commandListener: ((event: Event) => void) | null = null;

  async initialize(canvasId: string = 'bild-canvas'): Promise<void> {
    this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;

    if (!this.canvas) {
      throw new Error(`Canvas with id "${canvasId}" not found`);
    }

    if (this.useMock) {
      await this.initializeMockMode();
    } else {
      await this.initializeWasmMode();
    }
  }

  /**
   * Initialize mock mode for development
   */
  private async initializeMockMode(): Promise<void> {
    this.mockState = new MockBevyState();

    // Listen for commands via CustomEvent
    this.commandListener = ((event: CustomEvent<BevyCommand>) => {
      this.mockState?.processCommand(event.detail);
    }) as EventListener;

    window.addEventListener(
      `${EVENT_PREFIX}command`,
      this.commandListener as EventListener
    );

    telemetry.log('event', {
      message: 'Bevy Bridge initialized in MOCK mode',
    });

    console.log(
      '%c[BevyBridge] Initialized in MOCK mode',
      'color: #f59e0b; font-weight: bold; font-size: 12px',
      '\n  • Commands are simulated locally',
      '\n  • Click canvas to select entities',
      '\n  • All events have realistic latency (30-50ms)',
      '\n  • Access via window.__BEVY_MOCK_STATE__'
    );

    // Simulate canvas ready event
    setTimeout(() => {
      const event = new CustomEvent(`${EVENT_PREFIX}event`, {
        detail: {
          type: 'CanvasReady',
          payload: {
            width: this.canvas!.width || 800,
            height: this.canvas!.height || 600,
            timestamp: Date.now(),
          },
        } satisfies BevyEvent,
      });
      window.dispatchEvent(event);

      // Emit initial state
      this.emitMockEvent({
        type: 'HistoryChanged',
        payload: {
          canUndo: false,
          canRedo: false,
          timestamp: Date.now(),
        },
      });

      this.emitMockEvent({
        type: 'ClipboardChanged',
        payload: {
          hasContent: false,
          timestamp: Date.now(),
        },
      });

      this.emitMockEvent({
        type: 'ViewportChanged',
        payload: {
          zoomLevel: 1.0,
          timestamp: Date.now(),
        },
      });

      eventBus.markReady();
    }, 100);

    // Add click handler to simulate selecting entities
    this.canvas!.addEventListener('click', this.handleCanvasClick.bind(this));

    // Expose mock state for debugging
    (window as any).__BEVY_MOCK_STATE__ = this.mockState;
  }

  /**
   * Initialize real WASM mode
   */
  private async initializeWasmMode(): Promise<void> {
    // Listen for commands via CustomEvent
    this.commandListener = ((event: CustomEvent<BevyCommand>) => {
      if (this.wasmModule?.send_command) {
        this.wasmModule.send_command(JSON.stringify(event.detail));
      }
    }) as EventListener;

    window.addEventListener(
      `${EVENT_PREFIX}command`,
      this.commandListener as EventListener
    );

    try {
      // Import your Bevy WASM module when it exists
      // this.wasmModule = await import('../wasm/bevy_app.js');
      // await this.wasmModule.default();

      eventBus.markReady();
      telemetry.log('event', {
        message: 'Bevy Bridge initialized with WASM',
      });

      console.log('[BevyBridge] Initialized with Bevy WASM');
    } catch (error) {
      telemetry.log('error', {
        message: 'Failed to initialize WASM',
        error,
      });
      throw error;
    }
  }

  private emitMockEvent(event: BevyEvent): void {
    const customEvent = new CustomEvent(`${EVENT_PREFIX}event`, {
      detail: event,
    });
    window.dispatchEvent(customEvent);
  }

  private handleCanvasClick(event: MouseEvent): void {
    if (!this.mockState) return;

    // Simulate selecting an entity at click position
    const rect = this.canvas!.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;

    const mockEntityId = `entity-${Math.floor(x / 50)}-${Math.floor(y / 50)}`;

    // Multi-select with Shift, replace otherwise
    const currentState = this.mockState.getState();
    const newSelection = event.shiftKey
      ? [...currentState.selectedEntities, mockEntityId]
      : [mockEntityId];

    this.mockState.simulateSelection(newSelection);
  }

  destroy(): void {
    if (this.commandListener) {
      window.removeEventListener(
        `${EVENT_PREFIX}command`,
        this.commandListener as EventListener
      );
    }

    if (this.canvas) {
      this.canvas.removeEventListener('click', this.handleCanvasClick.bind(this));
    }

    this.mockState = null;
    this.wasmModule = null;
  }

  /**
   * Switch from mock to WASM mode (for testing)
   */
  async switchToWasm(): Promise<void> {
    this.destroy();
    this.useMock = false;
    await this.initialize();
  }

  /**
   * Get mock state (for debugging)
   */
  getMockState(): MockBevyState | null {
    return this.mockState;
  }
}

export const bevyBridge = new BevyBridge();
