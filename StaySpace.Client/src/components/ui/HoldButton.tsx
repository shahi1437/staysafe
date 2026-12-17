import React from 'react';

/** Fires only after being held, so a pocket or a child cannot set it off. Works with touch, mouse and keyboard. */
export const HoldButton: React.FC<{ seconds?: number; disabled?: boolean; onHeld: () => void; className?: string; children: React.ReactNode }> = ({ seconds = 3, disabled, onHeld, className = '', children }) => {
  const [holding, setHolding] = React.useState(false);
  const timer = React.useRef<number | undefined>(undefined);
  const stop = () => {
    window.clearTimeout(timer.current);
    setHolding(false);
  };
  const start = () => {
    if (disabled || holding) return;
    setHolding(true);
    timer.current = window.setTimeout(() => {
      setHolding(false);
      navigator.vibrate?.(200);
      onHeld();
    }, seconds * 1000);
  };
  React.useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <button
      type="button"
      disabled={disabled}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && !e.repeat && start()}
      onKeyUp={stop}
      className={`relative touch-none select-none overflow-hidden ${className}`}
    >
      <span aria-hidden="true" className="absolute inset-y-0 left-0 bg-rose-200" style={{ width: holding ? '100%' : 0, transition: holding ? `width ${seconds}s linear` : 'none' }} />
      <span className="relative flex items-center justify-center gap-2">{children}</span>
    </button>
  );
};
