import React from 'react';
import { useI18nStore } from '../../store/i18nStore';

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
    const isBn = useI18nStore.getState().lang === 'bn';
    return (
      <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
        <p className="text-lg font-bold text-slate-800">
          {isBn ? 'পেজটি দেখাতে সমস্যা হয়েছে' : 'This page ran into a problem'}
        </p>
        <p className="max-w-md text-sm text-slate-600">
          {isBn
            ? 'নিচের বাটনে চাপ দিয়ে পেজটি আবার খুলুন।'
            : 'Use the button below to open the page again.'}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="rounded-xl bg-teal-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-teal-700"
        >
          {isBn ? 'আবার খুলুন' : 'Open again'}
        </button>
      </div>
    );
  }
}
