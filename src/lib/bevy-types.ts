import { z } from 'zod';

// State Machine States (mirrored from Bevy)
export enum BevyMode {
  Select = 'Select',
  Draw = 'Draw',
  Edit = 'Edit',
  Pan = 'Pan',
  Zoom = 'Zoom',
}

// Event schemas for runtime validation
export const BevyEventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('ModeChanged'),
    payload: z.object({
      from: z.nativeEnum(BevyMode),
      to: z.nativeEnum(BevyMode),
      timestamp: z.number(),
    }),
  }),
  z.object({
    type: z.literal('SelectionChanged'),
    payload: z.object({
      entityIds: z.array(z.string()),
      timestamp: z.number(),
    }),
  }),
  z.object({
    type: z.literal('CanvasReady'),
    payload: z.object({
      width: z.number(),
      height: z.number(),
      timestamp: z.number(),
    }),
  }),
  z.object({
    type: z.literal('ClipboardChanged'),
    payload: z.object({
      hasContent: z.boolean(),
      timestamp: z.number(),
    }),
  }),
  z.object({
    type: z.literal('ViewportChanged'),
    payload: z.object({
      zoomLevel: z.number(),
      timestamp: z.number(),
    }),
  }),
  z.object({
    type: z.literal('HistoryChanged'),
    payload: z.object({
      canUndo: z.boolean(),
      canRedo: z.boolean(),
      timestamp: z.number(),
    }),
  }),
  // Resilience events
  z.object({
    type: z.literal('CommandRejected'),
    payload: z.object({
      commandId: z.string(),
      commandType: z.string(),
      reason: z.string(),
      timestamp: z.number(),
    }),
  }),
  z.object({
    type: z.literal('FullStateSync'),
    payload: z.object({
      mode: z.nativeEnum(BevyMode),
      selectedEntities: z.array(z.string()),
      canUndo: z.boolean(),
      canRedo: z.boolean(),
      hasClipboard: z.boolean(),
      zoomLevel: z.number(),
      timestamp: z.number(),
    }),
  }),
  z.object({
    type: z.literal('Error'),
    payload: z.object({
      message: z.string(),
      stack: z.string().optional(),
      timestamp: z.number(),
    }),
  }),
]);

export type BevyEvent = z.infer<typeof BevyEventSchema>;

// Commands from React to Bevy (with unique IDs for tracking)
export const BevyCommandSchema = z.discriminatedUnion('type', [
  // Mode commands
  z.object({
    type: z.literal('SetMode'),
    id: z.string(),
    payload: z.object({
      mode: z.nativeEnum(BevyMode),
    }),
  }),
  // History commands
  z.object({
    type: z.literal('Undo'),
    id: z.string(),
    payload: z.object({}),
  }),
  z.object({
    type: z.literal('Redo'),
    id: z.string(),
    payload: z.object({}),
  }),
  // Selection commands
  z.object({
    type: z.literal('Copy'),
    id: z.string(),
    payload: z.object({}),
  }),
  z.object({
    type: z.literal('Paste'),
    id: z.string(),
    payload: z.object({}),
  }),
  z.object({
    type: z.literal('DeleteSelection'),
    id: z.string(),
    payload: z.object({}),
  }),
  // View commands
  z.object({
    type: z.literal('ZoomIn'),
    id: z.string(),
    payload: z.object({}),
  }),
  z.object({
    type: z.literal('ZoomOut'),
    id: z.string(),
    payload: z.object({}),
  }),
  z.object({
    type: z.literal('ZoomToFit'),
    id: z.string(),
    payload: z.object({}),
  }),
  // Reconciliation commands
  z.object({
    type: z.literal('RequestFullSync'),
    id: z.string(),
    payload: z.object({}),
  }),
]);

export type BevyCommand = z.infer<typeof BevyCommandSchema>;

// State shape
export interface BevyState {
  mode: BevyMode;
  isReady: boolean;
  selectedEntities: string[];
  canUndo: boolean;
  canRedo: boolean;
  canCopy: boolean;
  canPaste: boolean;
  zoomLevel: number;
}
