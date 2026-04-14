# Quick Start Guide

## 🚀 Getting Started (1 minute)

### 1. View the App

The dev server is already running at **http://localhost:5174**

Open it in your browser and you'll see:
- Canvas (gray background)
- Toolbar at top-center
- "Command Palette" button at top-right
- Debug panel at bottom-right (dev mode only)

### 2. Try the Features

#### Mode Switching
- **Click toolbar buttons** to switch modes (Select, Draw, Edit, Pan)
- Watch the active button highlight in blue
- Check console for `[COMMAND]` and `[EVENT]` logs

#### Entity Selection
- **Click anywhere on canvas** to "select" an entity
- Delete/Copy buttons become enabled
- Multi-select with **Shift+Click**

#### Clipboard Operations
1. Click canvas to select entity
2. Click **Copy** button (or use context menu)
3. Click **Paste** button
4. New "copy" entity added to selection

#### History (Undo/Redo)
1. Do some actions (select, mode change, paste)
2. Click **Undo** button
3. Click **Redo** button
4. Watch state rewind/forward

#### Zoom Controls
- Click **Zoom In** (+) - percentage increases
- Click **Zoom Out** (-) - percentage decreases
- Click **Fit** icon - resets to 100%

#### Command Palette
- Press **Cmd+K** (or Ctrl+K on Windows)
- Type to search commands
- Press Enter to execute
- Commands disabled based on state (try Undo when nothing to undo)

#### Context Menu
- **Right-click on canvas**
- See Copy/Paste/Delete (enabled/disabled based on state)
- "Switch Mode" submenu
- Undo/Redo options

---

## 🔍 Debugging Tools

### Debug Panel (Bottom-Right)

**XState Machine:**
- State: `synced` (green) or `desynced` (red)
- Current mode
- Error count
- Last sync time

**Bevy State:**
- Ready status
- Selected entities count
- Zoom level
- Undo/Redo availability

**Pending Commands:**
- Shows commands waiting for Bevy response
- Retry count

**Recent Errors:**
- Last 5 errors
- Command rejections

**Manual Controls:**
- **Force Sync** - Trigger full state reconciliation
- **Export Logs** - Download telemetry JSON
- **Clear Logs** - Reset telemetry
- **Telemetry** - Show live event stream

### Browser Console

Open DevTools (F12) → Console tab

You'll see color-coded logs:
- 🔵 `[COMMAND]` - React → Bevy commands
- 🟢 `[EVENT]` - Bevy → React events
- 🔴 `[ERROR]` - Errors and rejections
- 🟡 `[RECONCILIATION]` - Full sync events
- 🟣 `[PERFORMANCE]` - Timing measurements

### Window Globals (for debugging)

Open console and try:
```javascript
// View all telemetry events
window.__BEVY_TELEMETRY__.getEvents()

// Get recent errors
window.__BEVY_TELEMETRY__.getRecentErrors(10)

// Export logs
window.__BEVY_TELEMETRY__.export()

// View pending commands
window.__BEVY_EVENT_BUS__.getPendingCommands()

// View mock Bevy state
window.__BEVY_MOCK_STATE__.getState()
```

### Redux DevTools

If you have Redux DevTools extension:
1. Open DevTools
2. Go to **Redux** tab
3. See **BevyStore**
4. Watch state updates in real-time
5. Time-travel through state changes

---

## 🧪 Testing Scenarios

### Test 1: Normal Operation
1. Switch to Draw mode
2. Click canvas to select entity
3. Copy the entity
4. Paste it
5. Undo
6. Redo
7. Zoom in/out

**Expected:** All actions work smoothly, UI updates reflect Bevy state

### Test 2: Command Rejection
Currently the mock accepts most commands, but you can test by:
1. Copy with nothing selected
2. See toast: "No selection to copy"

### Test 3: State Reconciliation
1. Open debug panel
2. Click "Force Sync"
3. See `FullStateSync` event in console
4. Toast: "State synchronized"

### Test 4: Performance
1. Rapidly click mode buttons
2. Watch console logs for timing
3. All events should complete in <50ms

### Test 5: Error Recovery
1. Open console
2. Throw an error: `throw new Error("test")`
3. Error boundary catches it
4. Automatic recovery attempted
5. Click "Try Recovery" button

---

## 📊 Understanding the Architecture

### Event Flow Example: Switching to Draw Mode

```
1. USER clicks Draw button
   ↓
2. REACT: Toolbar calls commands.setMode(BevyMode.Draw)
   ↓
3. ZUSTAND: setMode() sends command via eventBus
   ↓
4. EVENT BUS: Validates with Zod, generates ID
   ↓
5. EVENT BUS: Dispatches CustomEvent('bevy:command', {...})
   ↓
6. MOCK BEVY: Receives event, validates transition
   ↓
7. MOCK BEVY: Simulates 30-50ms processing delay
   ↓
8. MOCK BEVY: Dispatches CustomEvent('bevy:event', {type: 'ModeChanged', ...})
   ↓
9. EVENT BUS: Receives event, validates with Zod
   ↓
10. ZUSTAND: Event listener calls _updateMode(BevyMode.Draw)
    ↓
11. REACT: Toolbar re-renders with new mode highlighted
```

### Why the Latency?

Mock includes realistic 30-50ms delay to simulate:
- WASM execution time
- State machine processing
- Validation logic
- Event serialization

This helps catch race conditions during development.

---

## 🎯 Key Patterns

### Pattern 1: No Optimistic Updates

```typescript
// ❌ WRONG: Update UI immediately
setMode: (mode) => {
  set({ mode }); // Don't do this!
  eventBus.sendCommand(...);
}

// ✅ CORRECT: Wait for Bevy confirmation
setMode: (mode) => {
  eventBus.sendCommand(...);
  // UI updates when ModeChanged event arrives
}
```

**Why?** Bevy might reject the command (invalid transition, state mismatch). UI should never show invalid state.

### Pattern 2: Always Use Commands

```typescript
// ❌ WRONG: Direct state mutation
store.setState({ mode: BevyMode.Draw });

// ✅ CORRECT: Send command
commands.setMode(BevyMode.Draw);
```

**Why?** Bevy is the single source of truth. React state is read-only except via Bevy events.

### Pattern 3: Handle Rejections

```typescript
// Bevy rejects command
eventBus.onEvent('CommandRejected', (event) => {
  toast.error(event.payload.reason);
});
```

**Why?** User needs feedback when actions fail.

### Pattern 4: Reconciliation on Desync

```typescript
// Detected illegal state
if (!canTransition(current, next)) {
  eventBus.requestFullSync('invalid-transition');
}
```

**Why?** Prevents permanent desync. Full state sync is the "break glass" recovery mechanism.

---

## 🔧 Common Tasks

### Add a New Command

**1. Add to TypeScript types** (`src/lib/bevy-types.ts`):
```typescript
z.object({
  type: z.literal('NewCommand'),
  id: z.string(),
  payload: z.object({
    param: z.string(),
  }),
})
```

**2. Add to Zustand store** (`src/store/bevy-store.ts`):
```typescript
newCommand: (param: string) => {
  eventBus.sendCommand({
    type: 'NewCommand',
    payload: { param },
  });
}
```

**3. Add to mock Bevy** (`src/lib/bevy-bridge.ts`):
```typescript
case 'NewCommand':
  this.handleNewCommand(command);
  break;
```

**4. Add to UI** (toolbar, command palette, etc.)

### Add a New Event

**1. Add to TypeScript types**:
```typescript
z.object({
  type: z.literal('NewEvent'),
  payload: z.object({
    data: z.string(),
    timestamp: z.number(),
  }),
})
```

**2. Add event listener** (`src/store/bevy-store.ts`):
```typescript
eventBus.onEvent('NewEvent', (event) => {
  useBevyStore.getState()._updateSomething(event.payload.data);
});
```

**3. Emit from mock** (`src/lib/bevy-bridge.ts`):
```typescript
this.emitEvent({
  type: 'NewEvent',
  payload: { data: 'value', timestamp: Date.now() },
});
```

---

## 🐛 Troubleshooting

### "Nothing happens when I click a button"

**Check:**
1. Open console - are commands being sent?
2. Debug panel - is Bevy ready?
3. Debug panel - any recent errors?
4. Console - any `CommandRejected` events?

**Solution:** Check if command is disabled (e.g., Copy with no selection)

### "State seems stuck"

**Check:**
1. Debug panel - is state machine `desynced`?
2. Debug panel - any pending commands?
3. Console - any timeout errors?

**Solution:** Click "Force Sync" in debug panel

### "Performance is slow"

**Check:**
1. Console - are events taking >50ms?
2. Debug panel - are commands retrying?
3. Redux DevTools - are there many rapid updates?

**Solution:** 
- Check browser extensions (Redux DevTools can slow things)
- Close debug panel telemetry stream
- Check CPU usage (other tabs/processes)

### "Errors keep happening"

**Check:**
1. Debug panel - view error messages
2. Console - full stack traces
3. Export logs - download for analysis

**Solution:**
- Check error message for hints
- Try manual recovery ("Try Recovery" button)
- Reload page as last resort

---

## 📝 Next Steps

### For Development

1. **Customize UI**
   - Add more toolbar buttons
   - Customize command palette groups
   - Add keyboard shortcuts

2. **Add Features**
   - New modes (Zoom mode, etc.)
   - More entity operations
   - Canvas interactions (drag, resize)

3. **Test Edge Cases**
   - Rapid clicking
   - Invalid transitions
   - Network simulation (throttle, offline)

### For Bevy Integration

1. **Compile Bevy to WASM**
   ```bash
   cargo build --target wasm32-unknown-unknown
   ```

2. **Generate bindings**
   ```bash
   wasm-bindgen target/wasm32-unknown-unknown/release/bevy_app.wasm \
     --out-dir wasm --target web
   ```

3. **Update bridge**
   - Set `useMock = false`
   - Import WASM module
   - Test all commands

4. **Match type contract**
   - Implement all event types
   - Implement all command handlers
   - Test rejection scenarios

See `ARCHITECTURE.md` for full details.

---

## 🎓 Learning Resources

### In This Codebase

- **`ARCHITECTURE.md`** - Deep dive into patterns and decisions
- **`src/lib/bevy-types.ts`** - Type contract between React and Bevy
- **`src/lib/event-bus.ts`** - Communication layer internals
- **`src/lib/bevy-bridge.ts`** - Mock implementation reference
- **`src/lib/state-machine.ts`** - XState machine definition
- **`src/store/bevy-store.ts`** - Zustand patterns

### External Resources

- **XState Docs:** https://stately.ai/docs/xstate
- **Zustand Docs:** https://zustand-demo.pmnd.rs/
- **Zod Docs:** https://zod.dev/
- **Bevy WASM:** https://bevy-cheatbook.github.io/platforms/wasm.html
- **wasm-bindgen:** https://rustwasm.github.io/wasm-bindgen/

---

## 💡 Tips

1. **Use the Debug Panel** - It's your best friend for understanding state
2. **Watch the Console** - Color-coded logs show exact event flow
3. **Export Logs** - When debugging, export telemetry for analysis
4. **Test Rejections** - Try invalid actions to see error handling
5. **Force Sync** - When in doubt, reconcile state
6. **Redux DevTools** - Time-travel debugging is powerful
7. **Read ARCHITECTURE.md** - Understand the "why" behind patterns

---

## 🚢 Deployment Checklist

When you're ready for production:

- [ ] Replace mock with real WASM
- [ ] Test all commands with real Bevy
- [ ] Test rejection scenarios
- [ ] Load test with many entities
- [ ] Setup error reporting (Sentry)
- [ ] Setup analytics
- [ ] Performance profiling
- [ ] Bundle size optimization
- [ ] Remove debug panel from prod build
- [ ] Setup CI/CD

See `ARCHITECTURE.md` → "Production Deployment" section.

---

Enjoy building! 🎉
