import { useEffect } from 'react';
import { useMachine } from '@xstate/react';
import { Toaster } from 'sonner';
import { ContextMenu } from "@/app/context-menu";
import { CommandPalette } from "./app/command-palette";
import { Toolbar } from "./app/toolbar";
import { DebugPanel } from './app/debug-panel';
import { ErrorBoundary } from './components/error-boundary';
import { bevyBridge } from './lib/bevy-bridge';
import { bevyStateMachine } from './lib/state-machine';
import { telemetry } from './lib/telemetry';

export function App() {
  // XState machine to mirror Bevy state
  const [state] = useMachine(bevyStateMachine);

  useEffect(() => {
    telemetry.log('event', {
      message: 'App initializing',
    });

    // Initialize Bevy WASM bridge
    bevyBridge
      .initialize('bild-canvas')
      .then(() => {
        telemetry.log('event', {
          message: 'Bevy bridge initialized successfully',
        });
      })
      .catch((error) => {
        telemetry.log('error', {
          message: 'Failed to initialize Bevy bridge',
          error,
        });
        console.error('[App] Failed to initialize Bevy bridge:', error);
      });

    return () => {
      bevyBridge.destroy();
      telemetry.log('event', {
        message: 'App unmounting, cleaning up',
      });
    };
  }, []);

  // Log state machine transitions
  useEffect(() => {
    telemetry.log('event', {
      message: 'XState transition',
      state: state.value,
      context: state.context,
    });
  }, [state.value, state.context]);

  return (
    <ErrorBoundary>
      <div className="w-dvw h-dvh relative grid grid-cols-1 grid-row-1">
        {/* Canvas */}
        <ContextMenu>
          <canvas
            id="bild-canvas"
            className="absolute inset-0 bg-gray-50"
            width={800}
            height={600}
          />
        </ContextMenu>

        {/* UI Overlay */}
        <Toolbar />
        <CommandPalette />

        {/* Debug Panel (only in dev mode) */}
        {import.meta.env.DEV && <DebugPanel stateMachineState={state} />}

        {/* Toast Notifications */}
        <Toaster
          position="bottom-right"
          expand={false}
          richColors
          closeButton
        />
      </div>
    </ErrorBoundary>
  );
}
