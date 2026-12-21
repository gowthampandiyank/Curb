import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Curb ErrorBoundary caught error:', error, info);
  }

  handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  handleClearCacheAndReload = async () => {
    try {
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((key) => caches.delete(key)));
      }
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((reg) => reg.unregister()));
      }
    } catch {
      // ignore storage/SW cleanup errors and proceed to reload
    }
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          data-curb-flat="true"
          className="flex min-h-screen items-center justify-center bg-[var(--bg)] p-6 text-[var(--fg)]"
        >
          <div className="bento-card w-full max-w-md p-8 text-center">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-[12px] border border-[var(--border)] bg-[var(--surface-subtle)] text-[#7C5CE0]">
              <AlertTriangle className="h-6 w-6" strokeWidth={1.75} />
            </div>
            <h1 className="text-lg font-semibold text-[var(--fg)]">Something went wrong</h1>
            <p className="mt-2 break-words text-sm text-[var(--fg-muted)]">
              {this.state.message}
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="curb-btn-primary w-full"
              >
                <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
                Reload Curb
              </button>
              <button
                type="button"
                onClick={() => void this.handleClearCacheAndReload()}
                className="curb-btn-secondary w-full"
              >
                Clear Cache &amp; Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
