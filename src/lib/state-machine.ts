/**
 * Production-grade State Machine using XState
 * Mirrors Bevy's state machine with proper guards and error handling
 */
import { setup, fromCallback } from 'xstate';
import { BevyMode } from './bevy-types';
import { eventBus } from './event-bus';
import { telemetry } from './telemetry';

/**
 * Valid state transitions (matches Bevy's state machine)
 */
const validTransitions: Record<BevyMode, BevyMode[]> = {
  [BevyMode.Select]: [BevyMode.Draw, BevyMode.Edit, BevyMode.Pan, BevyMode.Zoom],
  [BevyMode.Draw]: [BevyMode.Select, BevyMode.Edit, BevyMode.Pan],
  [BevyMode.Edit]: [BevyMode.Select, BevyMode.Draw, BevyMode.Pan],
  [BevyMode.Pan]: [BevyMode.Select, BevyMode.Draw, BevyMode.Edit, BevyMode.Zoom],
  [BevyMode.Zoom]: [BevyMode.Select, BevyMode.Pan],
};

/**
 * Check if a transition is valid
 */
export function canTransition(from: BevyMode, to: BevyMode): boolean {
  if (from === to) return true;
  return validTransitions[from]?.includes(to) ?? false;
}

/**
 * XState machine that mirrors Bevy's state machine
 * Transitions ONLY in response to Bevy events (not user actions)
 */
export const bevyStateMachine = setup({
  types: {
    context: {} as {
      mode: BevyMode;
      lastSyncTimestamp: number;
      errorCount: number;
    },
    events: {} as
      | { type: 'MODE_CHANGED'; mode: BevyMode }
      | { type: 'FULL_SYNC'; mode: BevyMode }
      | { type: 'ERROR' }
      | { type: 'RESET' },
  },
  guards: {
    canTransitionToMode: ({ context, event }) => {
      if (event.type !== 'MODE_CHANGED') return true;
      return canTransition(context.mode, event.mode);
    },
    tooManyErrors: ({ context }) => {
      return context.errorCount > 5;
    },
  },
  actions: {
    updateMode: ({ context, event }) => {
      if (event.type === 'MODE_CHANGED' || event.type === 'FULL_SYNC') {
        context.mode = event.mode;
        context.lastSyncTimestamp = Date.now();
      }
    },
    logInvalidTransition: ({ context, event }) => {
      if (event.type === 'MODE_CHANGED') {
        telemetry.log('error', {
          message: 'Invalid state transition detected',
          from: context.mode,
          to: event.mode,
          validTransitions: validTransitions[context.mode],
        });
      }
    },
    incrementError: ({ context }) => {
      context.errorCount++;
    },
    requestFullSync: () => {
      telemetry.log('reconciliation', {
        message: 'State machine requesting full sync due to errors',
      });
      eventBus.requestFullSync('state-machine-error');
    },
    resetErrors: ({ context }) => {
      context.errorCount = 0;
    },
    applyFullSync: ({ context, event }) => {
      if (event.type === 'FULL_SYNC') {
        context.mode = event.mode;
        context.lastSyncTimestamp = Date.now();
        context.errorCount = 0;
      }
    },
  },
}).createMachine({
  id: 'bevyStateMachine',
  initial: 'synced',
  context: {
    mode: BevyMode.Select,
    lastSyncTimestamp: 0,
    errorCount: 0,
  },
  states: {
    synced: {
      on: {
        MODE_CHANGED: [
          {
            guard: 'canTransitionToMode',
            actions: ['updateMode', 'resetErrors'],
            target: 'synced',
          },
          {
            guard: { type: 'tooManyErrors' },
            actions: ['logInvalidTransition', 'requestFullSync'],
            target: 'desynced',
          },
          {
            actions: ['logInvalidTransition', 'incrementError'],
            target: 'synced',
          },
        ],
        FULL_SYNC: {
          actions: ['applyFullSync'],
          target: 'synced',
        },
        ERROR: {
          actions: ['incrementError'],
          target: 'synced',
        },
      },
    },
    desynced: {
      entry: () => {
        telemetry.log('reconciliation', {
          message: 'State machine entered DESYNCED state',
        });
      },
      on: {
        FULL_SYNC: {
          actions: ['applyFullSync'],
          target: 'synced',
        },
        RESET: {
          actions: ['resetErrors'],
          target: 'synced',
        },
      },
    },
  },
});

/**
 * Create an event listener service for XState
 * This connects Bevy events to XState transitions
 */
export const createBevyEventService = fromCallback(({ sendBack }) => {
  // Listen to Bevy events and send them to state machine
  const unsubscribeMode = eventBus.onEvent('ModeChanged', (event) => {
    sendBack({ type: 'MODE_CHANGED', mode: event.payload.to });
  });

  const unsubscribeSync = eventBus.onEvent('FullStateSync', (event) => {
    sendBack({ type: 'FULL_SYNC', mode: event.payload.mode });
  });

  const unsubscribeError = eventBus.onEvent('Error', () => {
    sendBack({ type: 'ERROR' });
  });

  // Cleanup
  return () => {
    unsubscribeMode();
    unsubscribeSync();
    unsubscribeError();
  };
});
