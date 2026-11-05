import { cn } from '../../lib/cn'
import type { ReactNode } from 'react'

type BadgeVariant = 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'indigo'

interface BadgeProps {
  variant?: BadgeVariant
  children: ReactNode
  className?: string
}

const variantClasses: Record<BadgeVariant, string> = {
  success: 'bg-emerald-100 text-emerald-700 ring-emerald-300/50',
  warning: 'bg-amber-100 text-amber-700 ring-amber-300/50',
  danger: 'bg-rose-100 text-rose-700 ring-rose-300/50',
  info: 'bg-sky-100 text-sky-700 ring-sky-300/50',
  neutral: 'bg-slate-100 text-slate-600 ring-slate-300/50',
  indigo: 'bg-indigo-100 text-indigo-700 ring-indigo-300/50',
}

export function Badge({ variant = 'neutral', children, className }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1',
        variantClasses[variant],
        className
      )}
    >
      {children}
    </span>
  )
}
