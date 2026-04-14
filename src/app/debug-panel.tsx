/**
 * Production-grade Debug Panel for development
 * Shows real-time telemetry, state machine status, and manual controls
 */
import { useState } from 'react';
import { type StateFrom } from 'xstate';
import { Button } from '@/components/ui/button';
import { useBevyState } from '@/hooks/use-bevy-state';
import { telemetry } from '@/lib/telemetry';
import { eventBus } from '@/lib/event-bus';
import { bevyBridge } from '@/lib/bevy-bridge';
import { bevyStateMachine } from '@/lib/state-machine';
import {
  ChevronDown,
  ChevronUp,
  Download,
  Trash2,
  RefreshCw,
  AlertCircle,
} from 'lucide-react';

interface DebugPanelProps {
  stateMachineState: StateFrom<typeof bevyStateMachine>;
}

export function DebugPanel({ stateMachineState }: DebugPanelProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [showTelemetry, setShowTelemetry] = useState(false);
  const bevyState = useBevyState();

  const handleExportLogs = () => {
    const logs = telemetry.export();
    const blob = new Blob([logs], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bevy-logs-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleClearLogs = () => {
    telemetry.clear();
  };

  const handleRequestSync = () => {
    eventBus.requestFullSync('debug-panel');
  };

  const pendingCommands = eventBus.getPendingCommands();
  const recentErrors = telemetry.getRecentErrors(5);
  const mockState = bevyBridge.getMockState();

  if (!isExpanded) {
    return (
      <div className="fixed bottom-4 right-4 z-50">
        <Button
          onClick={() => setIsExpanded(true)}
          variant="outline"
          size="sm"
          className="bg-black/80 text-white hover:bg-black/90 backdrop-blur-sm"
        >
          <AlertCircle className="w-4 h-4 mr-2" />
          Debug Panel
          <ChevronUp className="w-4 h-4 ml-2" />
        </Button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-4 right-4 z-50 w-96 max-h-[80vh] overflow-auto bg-black/90 text-white backdrop-blur-md rounded-lg shadow-2xl border border-white/20">
      {/* Header */}
      <div className="sticky top-0 bg-black/95 border-b border-white/20 p-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-5 h-5 text-yellow-400" />
          <h3 className="font-bold">Debug Panel</h3>
        </div>
        <Button
          onClick={() => setIsExpanded(false)}
          variant="ghost"
          size="sm"
          className="text-white hover:bg-white/10"
        >
          <ChevronDown className="w-4 h-4" />
        </Button>
      </div>

      {/* Content */}
      <div className="p-3 space-y-3">
        {/* State Machine Status */}
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-gray-400 uppercase">
            XState Machine
          </h4>
          <div className="bg-white/10 rounded p-2 space-y-1 text-xs font-mono">
            <div className="flex justify-between">
              <span className="text-gray-400">State:</span>
              <span
                className={
                  stateMachineState.value === 'synced'
                    ? 'text-green-400'
                    : 'text-red-400'
                }
              >
                {String(stateMachineState.value)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Mode:</span>
              <span className="text-blue-400">
                {stateMachineState.context.mode}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Errors:</span>
              <span className="text-yellow-400">
                {stateMachineState.context.errorCount}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Last Sync:</span>
              <span className="text-gray-300">
                {stateMachineState.context.lastSyncTimestamp
                  ? new Date(
                      stateMachineState.context.lastSyncTimestamp
                    ).toLocaleTimeString()
                  : 'Never'}
              </span>
            </div>
          </div>
        </div>

        {/* Bevy State */}
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-gray-400 uppercase">
            Bevy State
          </h4>
          <div className="bg-white/10 rounded p-2 space-y-1 text-xs font-mono">
            <div className="flex justify-between">
              <span className="text-gray-400">Ready:</span>
              <span className={bevyState.isReady ? 'text-green-400' : 'text-red-400'}>
                {bevyState.isReady ? 'Yes' : 'No'}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Selected:</span>
              <span className="text-blue-400">
                {bevyState.selectedEntities.length} entities
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Zoom:</span>
              <span className="text-purple-400">
                {Math.round(bevyState.zoomLevel * 100)}%
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Can Undo/Redo:</span>
              <span className="text-gray-300">
                {bevyState.canUndo ? '✓' : '✗'} / {bevyState.canRedo ? '✓' : '✗'}
              </span>
            </div>
          </div>
        </div>

        {/* Pending Commands */}
        {pendingCommands.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-yellow-400 uppercase flex items-center gap-2">
              <RefreshCw className="w-3 h-3 animate-spin" />
              Pending Commands ({pendingCommands.length})
            </h4>
            <div className="bg-yellow-500/20 rounded p-2 space-y-1">
              {pendingCommands.slice(0, 3).map((cmd) => (
                <div key={cmd.command.id} className="text-xs font-mono">
                  <span className="text-yellow-300">{cmd.command.type}</span>
                  <span className="text-gray-400 ml-2">
                    (retry: {cmd.retries})
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Errors */}
        {recentErrors.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-red-400 uppercase">
              Recent Errors ({recentErrors.length})
            </h4>
            <div className="bg-red-500/20 rounded p-2 space-y-1 max-h-32 overflow-auto">
              {recentErrors.slice(0, 5).map((event, i) => (
                <div key={i} className="text-xs">
                  <div className="text-red-300">{event.data.message}</div>
                  {event.data.reason && (
                    <div className="text-gray-400 ml-2">{event.data.reason}</div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Mock State */}
        {mockState && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-gray-400 uppercase">
              Mock Bevy State
            </h4>
            <div className="bg-white/10 rounded p-2 text-xs font-mono">
              <pre className="overflow-auto max-h-32">
                {JSON.stringify(mockState.getState(), null, 2)}
              </pre>
            </div>
          </div>
        )}

        {/* Controls */}
        <div className="space-y-2">
          <h4 className="text-xs font-semibold text-gray-400 uppercase">
            Manual Controls
          </h4>
          <div className="grid grid-cols-2 gap-2">
            <Button
              onClick={handleRequestSync}
              variant="outline"
              size="sm"
              className="text-xs bg-white/10 hover:bg-white/20 border-white/20"
            >
              <RefreshCw className="w-3 h-3 mr-1" />
              Force Sync
            </Button>
            <Button
              onClick={handleExportLogs}
              variant="outline"
              size="sm"
              className="text-xs bg-white/10 hover:bg-white/20 border-white/20"
            >
              <Download className="w-3 h-3 mr-1" />
              Export Logs
            </Button>
            <Button
              onClick={handleClearLogs}
              variant="outline"
              size="sm"
              className="text-xs bg-white/10 hover:bg-white/20 border-white/20"
            >
              <Trash2 className="w-3 h-3 mr-1" />
              Clear Logs
            </Button>
            <Button
              onClick={() => setShowTelemetry(!showTelemetry)}
              variant="outline"
              size="sm"
              className="text-xs bg-white/10 hover:bg-white/20 border-white/20"
            >
              Telemetry
            </Button>
          </div>
        </div>

        {/* Telemetry Stream */}
        {showTelemetry && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold text-gray-400 uppercase">
              Live Telemetry
            </h4>
            <div className="bg-white/10 rounded p-2 text-xs font-mono max-h-64 overflow-auto">
              {telemetry
                .getEvents()
                .slice(-20)
                .reverse()
                .map((event, i) => (
                  <div key={i} className="border-b border-white/10 py-1">
                    <div className="flex justify-between">
                      <span
                        className={
                          event.type === 'error'
                            ? 'text-red-400'
                            : event.type === 'command'
                            ? 'text-blue-400'
                            : 'text-green-400'
                        }
                      >
                        {event.type}
                      </span>
                      <span className="text-gray-500">
                        {new Date(event.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="text-gray-300 truncate">
                      {JSON.stringify(event.data).slice(0, 100)}
                    </div>
                  </div>
                ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="text-xs text-gray-500 text-center pt-2 border-t border-white/10">
          Open browser console (F12) for detailed logs
        </div>
      </div>
    </div>
  );
}
