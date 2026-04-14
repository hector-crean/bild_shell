import {
    ContextMenuContent,
    ContextMenuGroup,
    ContextMenuItem,
    ContextMenu as ContextMenuRoot,
    ContextMenuSeparator,
    ContextMenuShortcut,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
    ContextMenuTrigger,
} from "@/components/ui/context-menu"
import { useBevyCommands, useBevyState } from "@/hooks/use-bevy-state"
import { BevyMode } from "@/lib/bevy-types"
import type { ReactNode } from "react"


interface ContextMenuProps {
    children: ReactNode
}
export function ContextMenu({ children }: ContextMenuProps) {
    const commands = useBevyCommands()
    const state = useBevyState()

    return (
        <ContextMenuRoot>
            <ContextMenuTrigger className="w-full h-full">
                {children}
            </ContextMenuTrigger>
            <ContextMenuContent>
                <ContextMenuGroup>
                    <ContextMenuItem
                        onSelect={commands.copy}
                        disabled={!state.canCopy}
                    >
                        Copy
                        <ContextMenuShortcut>⌘C</ContextMenuShortcut>
                    </ContextMenuItem>
                    <ContextMenuItem
                        onSelect={commands.paste}
                        disabled={!state.canPaste}
                    >
                        Paste
                        <ContextMenuShortcut>⌘V</ContextMenuShortcut>
                    </ContextMenuItem>
                    <ContextMenuItem
                        onSelect={commands.deleteSelection}
                        disabled={!state.hasSelection}
                        variant="destructive"
                    >
                        Delete
                        <ContextMenuShortcut>⌫</ContextMenuShortcut>
                    </ContextMenuItem>
                </ContextMenuGroup>
                <ContextMenuSeparator />
                <ContextMenuSub>
                    <ContextMenuSubTrigger>Switch Mode</ContextMenuSubTrigger>
                    <ContextMenuSubContent>
                        <ContextMenuGroup>
                            <ContextMenuItem onSelect={() => commands.setMode(BevyMode.Select)}>
                                Select Mode
                            </ContextMenuItem>
                            <ContextMenuItem onSelect={() => commands.setMode(BevyMode.Draw)}>
                                Draw Mode
                            </ContextMenuItem>
                            <ContextMenuItem onSelect={() => commands.setMode(BevyMode.Edit)}>
                                Edit Mode
                            </ContextMenuItem>
                            <ContextMenuItem onSelect={() => commands.setMode(BevyMode.Pan)}>
                                Pan Mode
                            </ContextMenuItem>
                        </ContextMenuGroup>
                    </ContextMenuSubContent>
                </ContextMenuSub>
                <ContextMenuSeparator />
                <ContextMenuGroup>
                    <ContextMenuItem
                        onSelect={commands.undo}
                        disabled={!state.canUndo}
                    >
                        Undo
                        <ContextMenuShortcut>⌘Z</ContextMenuShortcut>
                    </ContextMenuItem>
                    <ContextMenuItem
                        onSelect={commands.redo}
                        disabled={!state.canRedo}
                    >
                        Redo
                        <ContextMenuShortcut>⇧⌘Z</ContextMenuShortcut>
                    </ContextMenuItem>
                </ContextMenuGroup>
            </ContextMenuContent>
        </ContextMenuRoot>
    )
}
