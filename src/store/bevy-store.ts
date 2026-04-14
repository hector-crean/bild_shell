/**
 * Production-grade Zustand store
 * State updates ONLY from Bevy events (no optimistic updates)
 */
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';
import { eventBus } from '@/lib/event-bus';
import { BevyMode, type BevyState } from '@/lib/bevy-types';
import { telemetry } from '@/lib/telemetry';
import { toast } from 'sonner';

interface BevyStore extends BevyState {
  // Mode actions
  setMode: (mode: BevyMode) => void;

  // History actions
  undo: () => void;
  redo: () => void;

  // Selection actions
  copy: () => void;
  paste: () => void;
  deleteSelection: () => void;

  // View actions
  zoomIn: () => void;
  zoomOut: () => void;
  zoomToFit: () => void;

  // Reconciliation
  requestFullSync: (reason?: string) => void;

  // Internal state updates (from Bevy events)
  _updateMode: (mode: BevyMode) => void;
  _updateSelection: (entityIds: string[]) => void;
  _updateClipboard: (hasContent: boolean) => void;
  _updateHistory: (canUndo: boolean, canRedo: boolean) => void;
  _updateViewport: (zoomLevel: number) => void;
  _applyFullSync: (payload: any) => void;
  _markReady: () => void;
}

export const useBevyStore = create<BevyStore>()(
  devtools(
    (set, get) => ({
      // Initial state
      mode: BevyMode.Select,
      isReady: false,
      selectedEntities: [],
      canUndo: false,
      canRedo: false,
      canCopy: false,
      canPaste: false,
      zoomLevel: 1.0,

      // Mode actions - send command to Bevy (NO optimistic update)
      setMode: (mode) => {
        telemetry.log('command', {
          message: 'Requesting mode change',
          from: get().mode,
          to: mode,
        });

        eventBus.sendCommand({
          type: 'SetMode',
          payload: { mode },
        });
      },

      // History actions
      undo: () => {
        if (!get().canUndo) {
          toast.warning('Nothing to undo');
          return;
        }

        eventBus.sendCommand({
          type: 'Undo',
          payload: {},
        });
      },

      redo: () => {
        if (!get().canRedo) {
          toast.warning('Nothing to redo');
          return;
        }

        eventBus.sendCommand({
          type: 'Redo',
          payload: {},
        });
      },

      // Selection actions
      copy: () => {
        if (!get().canCopy) {
          toast.warning('No selection to copy');
          return;
        }

        eventBus.sendCommand({
          type: 'Copy',
          payload: {},
        });

        toast.success('Copied to clipboard');
      },

      paste: () => {
        if (!get().canPaste) {
          toast.warning('Clipboard is empty');
          return;
        }

        eventBus.sendCommand({
          type: 'Paste',
          payload: {},
        });
      },

      deleteSelection: () => {
        if (!get().canCopy) {
          toast.warning('No selection to delete');
          return;
        }

        eventBus.sendCommand({
          type: 'DeleteSelection',
          payload: {},
        });
      },

      // View actions
      zoomIn: () => {
        eventBus.sendCommand({
          type: 'ZoomIn',
          payload: {},
        });
      },

      zoomOut: () => {
        eventBus.sendCommand({
          type: 'ZoomOut',
          payload: {},
        });
      },

      zoomToFit: () => {
        eventBus.sendCommand({
          type: 'ZoomToFit',
          payload: {},
        });
      },

      // Request full state reconciliation
      requestFullSync: (reason = 'manual') => {
        telemetry.log('reconciliation', {
          message: 'Requesting full sync from UI',
          reason,
        });

        eventBus.requestFullSync(reason);
        toast.info('Syncing state with Bevy...');
      },

      // Internal updates from Bevy events
      _updateMode: (mode) => {
        telemetry.log('event', {
          message: 'Mode updated from Bevy',
          mode,
        });

        set({ mode });
      },

      _updateSelection: (entityIds) => {
        telemetry.log('event', {
          message: 'Selection updated from Bevy',
          count: entityIds.length,
        });

        set({
          selectedEntities: entityIds,
          canCopy: entityIds.length > 0,
        });
      },

      _updateClipboard: (hasContent) => {
        set({ canPaste: hasContent });
      },

      _updateHistory: (canUndo, canRedo) => {
        set({ canUndo, canRedo });
      },

      _updateViewport: (zoomLevel) => {
        set({ zoomLevel });
      },

      _applyFullSync: (payload) => {
        telemetry.log('reconciliation', {
          message: 'Applying full state sync',
          payload,
        });

        set({
          mode: payload.mode,
          selectedEntities: payload.selectedEntities,
          canUndo: payload.canUndo,
          canRedo: payload.canRedo,
          canPaste: payload.hasClipboard,
          canCopy: payload.selectedEntities.length > 0,
          zoomLevel: payload.zoomLevel,
        });

        toast.success('State synchronized');
      },

      _markReady: () => {
        telemetry.log('event', {
          message: 'Bevy marked as ready',
        });

        set({ isReady: true });
        toast.success('Bevy engine ready');
      },
    }),
    { name: 'BevyStore' }
  )
);

// Setup event listeners to update store from Bevy events
eventBus.onEvent('ModeChanged', (event) => {
  useBevyStore.getState()._updateMode(event.payload.to);
});

eventBus.onEvent('SelectionChanged', (event) => {
  useBevyStore.getState()._updateSelection(event.payload.entityIds);
});

eventBus.onEvent('ClipboardChanged', (event) => {
  useBevyStore.getState()._updateClipboard(event.payload.hasContent);
});

eventBus.onEvent('HistoryChanged', (event) => {
  useBevyStore.getState()._updateHistory(event.payload.canUndo, event.payload.canRedo);
});

eventBus.onEvent('ViewportChanged', (event) => {
  useBevyStore.getState()._updateViewport(event.payload.zoomLevel);
});

eventBus.onEvent('CanvasReady', () => {
  useBevyStore.getState()._markReady();
});

eventBus.onEvent('FullStateSync', (event) => {
  useBevyStore.getState()._applyFullSync(event.payload);
});

// Handle command rejections with user feedback
eventBus.onEvent('CommandRejected', (event) => {
  const { commandType, reason } = event.payload;

  telemetry.log('error', {
    message: 'Command rejected by Bevy',
    commandType,
    reason,
  });

  // Show user-friendly error message
  toast.error(`Action failed: ${reason}`, {
    description: `Command: ${commandType}`,
  });
});

// Handle errors
eventBus.onEvent('Error', (event) => {
  const { message } = event.payload;

  telemetry.log('error', {
    message: 'Error from Bevy',
    error: message,
  });

  toast.error('Bevy Error', {
    description: message,
  });
});
