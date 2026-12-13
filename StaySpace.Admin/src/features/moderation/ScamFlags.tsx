import { useQuery } from '@tanstack/react-query'
import { AlertTriangle } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import apiClient from '../../lib/apiClient'

interface ScamFlag {
  propertyId: string
  title: string
  ownerName: string
  area: string
  city: string
  baseRent: number
  isApproved: boolean
  riskScore: number
  reasons: { code: string; detail: string }[]
}

const REASONS: Record<string, string> = {
  PHOTO_OTHER_OWNER: "Same photo as another owner's listing",
  PHOTO_SAME_OWNER: "Same photo on this owner's other listings",
  PRICE_LOW: 'Rent is far below the area (listed / typical)',
  ADVANCE_PAYMENT: 'Asks for money before a visit',
}

interface ScamFlagsProps {
  onUnpublish: (propertyId: string) => void
  busy: boolean
}

export function ScamFlags({ onUnpublish, busy }: ScamFlagsProps) {
  const { data } = useQuery<ScamFlag[]>({
    queryKey: ['scam-flags'],
    queryFn: async () => (await apiClient.get('/admin/property-moderation/scam-flags')).data ?? [],
    retry: false,
  })
  if (!Array.isArray(data) || data.length === 0) return null

  return (
    <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5">
      <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <AlertTriangle className="h-4 w-4 text-amber-600" /> Worth a closer look ({data.length})
      </h2>
      <p className="mt-1 text-xs text-slate-600">Found automatically. Check the listing yourself before taking it down.</p>
      <ul className="mt-4 max-h-96 divide-y divide-amber-200 overflow-y-auto pr-2">
        {data.map((flag) => (
          <li key={flag.propertyId} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">
                {flag.title} <Badge variant={flag.riskScore >= 50 ? 'danger' : 'warning'}>Risk {flag.riskScore}</Badge>
              </p>
              <p className="text-xs text-slate-600">
                {flag.ownerName}, {flag.area}, {flag.city}, ৳{flag.baseRent.toLocaleString()}
              </p>
              <ul className="mt-1 list-disc pl-4 text-xs text-slate-700">
                {flag.reasons.map((reason) => (
                  <li key={reason.code + reason.detail}>
                    {REASONS[reason.code] ?? reason.code}: {reason.detail}
                  </li>
                ))}
              </ul>
            </div>
            {flag.isApproved ? (
              <Button variant="danger" size="sm" disabled={busy} onClick={() => onUnpublish(flag.propertyId)}>
                Unpublish
              </Button>
            ) : (
              <span className="text-xs font-semibold text-slate-600">Not public</span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
