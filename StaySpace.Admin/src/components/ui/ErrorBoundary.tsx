import React from 'react';

/** Shows a message with a reload button instead of a blank page when a screen crashes. */
export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    // Passes the crash on to the browser, so the console and error tracking still see it.
    window.reportError?.(error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg font-bold">This page ran into a problem</p>
        <p className="max-w-md text-sm opacity-80">Use the button below to open the page again.</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Open again
        </button>
      </div>
    );
  }
}
