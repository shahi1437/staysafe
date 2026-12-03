import React, { useId } from 'react';
import { cn } from '../../lib/cn';

interface BrandLogoProps {
  surface?: 'auto' | 'dark';
  size?: 'sm' | 'md';
  subtitle?: string;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  surface = 'auto',
  size = 'md',
  subtitle,
  className,
}) => {
  const gradId = useId().replace(/:/g, '');
  const isDark = surface === 'dark';

  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      {/* Custom Architectural Home-Portal Emblem */}
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={cn(
          'shrink-0 drop-shadow-xs transition-transform duration-200 group-hover:scale-105',
          size === 'sm' ? 'h-8 w-8' : 'h-9 w-9',
        )}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`brand-${gradId}`} x1="0" y1="0" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#0d9488" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>
        <rect width="36" height="36" rx="10" fill={`url(#brand-${gradId})`} />
        <rect
          x="0.75"
          y="0.75"
          width="34.5"
          height="34.5"
          rx="9.25"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.5"
        />
        {/* Clean pitched roof */}
        <path
          d="M8.5 17L18 9L27.5 17"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Home frame */}
        <path
          d="M11.5 15.8V25.2C11.5 26.0284 12.1716 26.7 13 26.7H23C23.8284 26.7 24.5 26.0284 24.5 25.2V15.8"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Inner portal doorway accent */}
        <path
          d="M15.6 26.7V21.2C15.6 19.8745 16.6745 18.8 18 18.8C19.3255 18.8 20.4 19.8745 20.4 21.2V26.7"
          fill="rgba(255,255,255,0.2)"
          stroke="#A7F3D0"
          strokeWidth="1.9"
          strokeLinecap="round"
        />
      </svg>

      {/* Wordmark Typography */}
      <div className="flex flex-col leading-none">
        <div className="flex items-baseline gap-1">
          <span
            className={cn(
              'font-black tracking-[-0.03em]',
              size === 'sm' ? 'text-lg' : 'text-[20px]',
              isDark ? 'text-white' : 'text-slate-900',
            )}
          >
            Stay
            <span className={isDark ? 'text-teal-400' : 'text-teal-600'}>Space</span>
          </span>
        </div>
        {subtitle && (
          <span
            className={cn(
              'mt-0.5 text-[9.5px] font-bold uppercase tracking-[0.14em]',
              isDark ? 'text-slate-400' : 'text-slate-500',
            )}
          >
            {subtitle}
          </span>
        )}
      </div>
    </div>
  );
};
