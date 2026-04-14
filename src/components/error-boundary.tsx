/**
 * Production-grade Error Boundary with automatic recovery
 */
import React, { Component, type ReactNode } from 'react';
import { eventBus } from '@/lib/event-bus';
import { telemetry } from '@/lib/telemetry';
import { Button } from './ui/button';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
  attemptedRecovery: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      attemptedRecovery: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    telemetry.log('error', {
      message: 'React Error Boundary caught error',
      error: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
    });

    this.setState({
      error,
      errorInfo,
    });

    // Attempt automatic recovery via full sync
    if (!this.state.attemptedRecovery) {
      console.warn('[ErrorBoundary] Attempting automatic recovery via full sync');

      setTimeout(() => {
        eventBus.requestFullSync('error-boundary-recovery');
        this.setState({ attemptedRecovery: true });
      }, 1000);
    }
  }

  handleReset = (): void => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      attemptedRecovery: false,
    });

    // Request full sync on manual reset
    eventBus.requestFullSync('manual-reset');
  };

  handleReload = (): void => {
    window.location.reload();
  };

  render(): ReactNode {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      return (
        <div className="min-h-screen w-full flex items-center justify-center bg-gray-50">
          <div className="max-w-md w-full bg-white rounded-lg shadow-lg p-6 space-y-4">
            <div className="space-y-2">
              <h1 className="text-2xl font-bold text-red-600">
                Something went wrong
              </h1>
              <p className="text-gray-600">
                The application encountered an unexpected error.
                {this.state.attemptedRecovery && (
                  <span className="block mt-2 text-sm">
                    Automatic recovery was attempted.
                  </span>
                )}
              </p>
            </div>

            {this.state.error && (
              <details className="text-sm bg-gray-100 p-3 rounded">
                <summary className="cursor-pointer font-semibold text-gray-700">
                  Error Details
                </summary>
                <div className="mt-2 space-y-2">
                  <p className="text-red-600 font-mono">
                    {this.state.error.message}
                  </p>
                  {this.state.error.stack && (
                    <pre className="text-xs overflow-auto max-h-40 text-gray-600">
                      {this.state.error.stack}
                    </pre>
                  )}
                </div>
              </details>
            )}

            <div className="flex gap-2">
              <Button
                onClick={this.handleReset}
                variant="default"
                className="flex-1"
              >
                Try Recovery
              </Button>
              <Button
                onClick={this.handleReload}
                variant="outline"
                className="flex-1"
              >
                Reload Page
              </Button>
            </div>

            <div className="text-xs text-gray-500 space-y-1">
              <p>
                This error has been logged for debugging.
              </p>
              <p>
                If the problem persists, check the console (F12) for more details.
              </p>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
