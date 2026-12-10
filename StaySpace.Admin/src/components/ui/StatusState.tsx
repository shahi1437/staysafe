import React from 'react';
import { AlertCircle, Inbox, Loader2 } from 'lucide-react';
import { Button } from './Button';

interface StatusStateProps {
  variant: 'loading' | 'empty' | 'error';
  title?: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}

export const StatusState: React.FC<StatusStateProps> = ({
  variant,
  title,
  message,
  actionLabel,
  onAction,
  className = '',
}) => {
  if (variant === 'loading') {
    return (
      <div className={`flex flex-col items-center justify-center py-10 text-center ${className}`}>
        <Loader2 className="h-5 w-5 animate-spin text-indigo-600 mb-2" />
        <p className="text-sm text-slate-500">{message || 'Loading...'}</p>
      </div>
    );
  }

  const isError = variant === 'error';
  const Icon = isError ? AlertCircle : Inbox;

  return (
    <div
      className={`flex flex-col items-center justify-center rounded-xl border px-6 py-10 text-center ${
        isError ? 'border-rose-200 bg-rose-50/50' : 'border-slate-200 bg-slate-50/60'
      } ${className}`}
    >
      <Icon className={`h-7 w-7 mb-2 ${isError ? 'text-rose-500' : 'text-slate-400'}`} />
      {title && <p className={`text-sm font-semibold ${isError ? 'text-rose-800' : 'text-slate-800'}`}>{title}</p>}
      {message && <p className="mt-1 max-w-md text-xs text-slate-500">{message}</p>}
      {actionLabel && onAction && (
        <Button variant="secondary" size="sm" onClick={onAction} className="mt-4">
          {actionLabel}
        </Button>
      )}
    </div>
  );
};
