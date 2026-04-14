import {
    ClipboardPasteIcon,
    CopyIcon,
    Edit3Icon,
    HandIcon,
    Maximize2Icon,
    MousePointer2Icon,
    PencilIcon,
    RedoIcon,
    TrashIcon,
    UndoIcon,
    ZoomInIcon,
    ZoomOutIcon,
} from "lucide-react"
import * as React from "react"

import { Button } from "@/components/ui/button"
import {
    Command,
    CommandDialog,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
    CommandSeparator,
    CommandShortcut,
} from "@/components/ui/command"
import { useBevyCommands, useBevyState } from "@/hooks/use-bevy-state"
import { BevyMode } from "@/lib/bevy-types"

export function CommandPalette() {
    const [open, setOpen] = React.useState(false)
    const commands = useBevyCommands()
    const state = useBevyState()

    React.useEffect(() => {
        const down = (e: KeyboardEvent) => {
            if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault()
                setOpen((open) => !open)
            }
        }

        document.addEventListener("keydown", down)
        return () => document.removeEventListener("keydown", down)
    }, [])

    const handleCommand = (callback: () => void) => {
        callback()
        setOpen(false)
    }

    return (
        <>
            <Button
                onClick={() => setOpen(true)}
                variant="outline"
                className="w-fit absolute top-2 right-2 text-sm"
            >
                <span className="mr-2">Command Palette</span>
                <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
                    <span className="text-xs">⌘</span>K
                </kbd>
            </Button>
            <CommandDialog open={open} onOpenChange={setOpen}>
                <Command>
                    <CommandInput placeholder="Type a command or search..." />
                    <CommandList>
                        <CommandEmpty>No results found.</CommandEmpty>
                        <CommandGroup heading="Modes">
                            <CommandItem onSelect={() => handleCommand(() => commands.setMode(BevyMode.Select))}>
                                <MousePointer2Icon />
                                <span>Select Mode</span>
                                <CommandShortcut>V</CommandShortcut>
                            </CommandItem>
                            <CommandItem onSelect={() => handleCommand(() => commands.setMode(BevyMode.Draw))}>
                                <PencilIcon />
                                <span>Draw Mode</span>
                                <CommandShortcut>P</CommandShortcut>
                            </CommandItem>
                            <CommandItem onSelect={() => handleCommand(() => commands.setMode(BevyMode.Edit))}>
                                <Edit3Icon />
                                <span>Edit Mode</span>
                                <CommandShortcut>E</CommandShortcut>
                            </CommandItem>
                            <CommandItem onSelect={() => handleCommand(() => commands.setMode(BevyMode.Pan))}>
                                <HandIcon />
                                <span>Pan Mode</span>
                                <CommandShortcut>H</CommandShortcut>
                            </CommandItem>
                        </CommandGroup>
                        <CommandSeparator />
                        <CommandGroup heading="Edit">
                            <CommandItem
                                onSelect={() => handleCommand(commands.undo)}
                                disabled={!state.canUndo}
                            >
                                <UndoIcon />
                                <span>Undo</span>
                                <CommandShortcut>⌘Z</CommandShortcut>
                            </CommandItem>
                            <CommandItem
                                onSelect={() => handleCommand(commands.redo)}
                                disabled={!state.canRedo}
                            >
                                <RedoIcon />
                                <span>Redo</span>
                                <CommandShortcut>⇧⌘Z</CommandShortcut>
                            </CommandItem>
                            <CommandItem
                                onSelect={() => handleCommand(commands.copy)}
                                disabled={!state.canCopy}
                            >
                                <CopyIcon />
                                <span>Copy</span>
                                <CommandShortcut>⌘C</CommandShortcut>
                            </CommandItem>
                            <CommandItem
                                onSelect={() => handleCommand(commands.paste)}
                                disabled={!state.canPaste}
                            >
                                <ClipboardPasteIcon />
                                <span>Paste</span>
                                <CommandShortcut>⌘V</CommandShortcut>
                            </CommandItem>
                            <CommandItem
                                onSelect={() => handleCommand(commands.deleteSelection)}
                                disabled={!state.hasSelection}
                            >
                                <TrashIcon />
                                <span>Delete</span>
                                <CommandShortcut>⌫</CommandShortcut>
                            </CommandItem>
                        </CommandGroup>
                        <CommandSeparator />
                        <CommandGroup heading="View">
                            <CommandItem onSelect={() => handleCommand(commands.zoomIn)}>
                                <ZoomInIcon />
                                <span>Zoom In</span>
                                <CommandShortcut>⌘+</CommandShortcut>
                            </CommandItem>
                            <CommandItem onSelect={() => handleCommand(commands.zoomOut)}>
                                <ZoomOutIcon />
                                <span>Zoom Out</span>
                                <CommandShortcut>⌘-</CommandShortcut>
                            </CommandItem>
                            <CommandItem onSelect={() => handleCommand(commands.zoomToFit)}>
                                <Maximize2Icon />
                                <span>Zoom to Fit</span>
                                <CommandShortcut>⇧⌘0</CommandShortcut>
                            </CommandItem>
                        </CommandGroup>
                    </CommandList>
                </Command>
            </CommandDialog>
        </>
    )
}
