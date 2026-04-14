import { Button } from '@/components/ui/button';
import { useBevyState, useBevyCommands } from '@/hooks/use-bevy-state';
import { BevyMode } from '@/lib/bevy-types';
import {
  MousePointer2,
  Pencil,
  Edit3,
  Hand,
  Undo,
  Redo,
  Copy,
  ClipboardPaste,
  Trash,
  ZoomIn,
  ZoomOut,
  Maximize2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

const modeConfig = {
  [BevyMode.Select]: { icon: MousePointer2, label: 'Select' },
  [BevyMode.Draw]: { icon: Pencil, label: 'Draw' },
  [BevyMode.Edit]: { icon: Edit3, label: 'Edit' },
  [BevyMode.Pan]: { icon: Hand, label: 'Pan' },
  [BevyMode.Zoom]: { icon: Hand, label: 'Zoom' },
};

export function Toolbar() {
  const state = useBevyState();
  const commands = useBevyCommands();

  if (!state.isReady) {
    return null;
  }

  const { mode, canUndo, canRedo, canCopy, canPaste, hasSelection, zoomLevel } = state;

  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-white/90 backdrop-blur-sm border rounded-lg p-2 shadow-lg">
      {/* Mode Section */}
      <div className="flex gap-1 pr-2 border-r">
        {Object.entries(modeConfig).map(([modeName, config]) => {
          const Icon = config.icon;
          const isActive = mode === modeName;

          return (
            <Button
              key={modeName}
              variant={isActive ? 'default' : 'ghost'}
              size="sm"
              onClick={() => commands.setMode(modeName as BevyMode)}
              className={cn(
                'w-9 h-9 p-0',
                isActive && 'bg-blue-500 text-white hover:bg-blue-600'
              )}
              title={config.label}
            >
              <Icon className="w-4 h-4" />
            </Button>
          );
        })}
      </div>

      {/* History Section */}
      <div className="flex gap-1 pr-2 border-r">
        <Button
          variant="ghost"
          size="sm"
          onClick={commands.undo}
          disabled={!canUndo}
          className="w-9 h-9 p-0"
          title="Undo"
        >
          <Undo className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={commands.redo}
          disabled={!canRedo}
          className="w-9 h-9 p-0"
          title="Redo"
        >
          <Redo className="w-4 h-4" />
        </Button>
      </div>

      {/* Selection Section */}
      <div className="flex gap-1 pr-2 border-r">
        <Button
          variant="ghost"
          size="sm"
          onClick={commands.copy}
          disabled={!canCopy}
          className="w-9 h-9 p-0"
          title="Copy"
        >
          <Copy className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={commands.paste}
          disabled={!canPaste}
          className="w-9 h-9 p-0"
          title="Paste"
        >
          <ClipboardPaste className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={commands.deleteSelection}
          disabled={!hasSelection}
          className="w-9 h-9 p-0"
          title="Delete"
        >
          <Trash className="w-4 h-4" />
        </Button>
      </div>

      {/* View Section */}
      <div className="flex gap-1 items-center">
        <Button
          variant="ghost"
          size="sm"
          onClick={commands.zoomOut}
          className="w-9 h-9 p-0"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </Button>
        <span className="text-xs font-mono text-muted-foreground min-w-12 text-center">
          {Math.round(zoomLevel * 100)}%
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={commands.zoomIn}
          className="w-9 h-9 p-0"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={commands.zoomToFit}
          className="w-9 h-9 p-0"
          title="Zoom to Fit"
        >
          <Maximize2 className="w-4 h-4" />
        </Button>
      </div>
    </div>
  );
}
