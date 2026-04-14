import { useBevyStore } from '@/store/bevy-store';

/**
 * Hook to access Bevy state
 */
export function useBevyState() {
  const mode = useBevyStore((state) => state.mode);
  const isReady = useBevyStore((state) => state.isReady);
  const selectedEntities = useBevyStore((state) => state.selectedEntities);
  const canUndo = useBevyStore((state) => state.canUndo);
  const canRedo = useBevyStore((state) => state.canRedo);
  const canCopy = useBevyStore((state) => state.canCopy);
  const canPaste = useBevyStore((state) => state.canPaste);
  const zoomLevel = useBevyStore((state) => state.zoomLevel);

  return {
    mode,
    isReady,
    selectedEntities,
    canUndo,
    canRedo,
    canCopy,
    canPaste,
    zoomLevel,
    hasSelection: selectedEntities.length > 0,
  };
}

/**
 * Hook to access Bevy commands
 */
export function useBevyCommands() {
  return {
    // Mode
    setMode: useBevyStore((state) => state.setMode),

    // History
    undo: useBevyStore((state) => state.undo),
    redo: useBevyStore((state) => state.redo),

    // Selection
    copy: useBevyStore((state) => state.copy),
    paste: useBevyStore((state) => state.paste),
    deleteSelection: useBevyStore((state) => state.deleteSelection),

    // View
    zoomIn: useBevyStore((state) => state.zoomIn),
    zoomOut: useBevyStore((state) => state.zoomOut),
    zoomToFit: useBevyStore((state) => state.zoomToFit),
  };
}
