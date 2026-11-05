import { cn } from '../../lib/cn'
import type { ReactNode } from 'react'
import { TrendingUp, TrendingDown } from 'lucide-react'

interface StatCardProps {
  title: string
  value: string | number
  change?: number
  icon: ReactNode
  color?: 'indigo' | 'emerald' | 'rose' | 'amber' | 'sky'
}

const colorMap = {
  indigo: 'bg-indigo-100 text-indigo-600',
  emerald: 'bg-emerald-100 text-emerald-600',
  rose: 'bg-rose-100 text-rose-600',
  amber: 'bg-amber-100 text-amber-600',
  sky: 'bg-sky-100 text-sky-600',
}

export function StatCard({ title, value, change, icon, color = 'indigo' }: StatCardProps) {
  const isPositive = change !== undefined && change >= 0
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-start justify-between">
        <p className="text-sm font-medium text-slate-500">{title}</p>
        <span className={cn('rounded-lg p-2', colorMap[color])}>
          {icon}
        </span>
      </div>
      <div>
        <p className="text-2xl font-bold text-slate-900">{value}</p>
        {change !== undefined && (
          <div className={cn('mt-1 flex items-center gap-1 text-xs font-medium', isPositive ? 'text-emerald-600' : 'text-rose-600')}>
            {isPositive ? <TrendingUp className="h-3.5 w-3.5" /> : <TrendingDown className="h-3.5 w-3.5" />}
            <span>{isPositive ? '+' : ''}{change}% from last month</span>
          </div>
        )}
      </div>
    </div>
  )
}
