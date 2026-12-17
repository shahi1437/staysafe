import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Flag } from 'lucide-react'
import toast from 'react-hot-toast'
import { Button } from '../../components/ui/Button'
import apiClient from '../../lib/apiClient'

interface ReportedListing {
  propertyId: string
  title: string
  ownerName: string
  area: string
  city: string
  isApproved: boolean
  count: number
  reasons: string[]
  details: string[]
}

const REASONS: Record<string, string> = {
  Fake: 'Fake photos or home',
  Broker: 'A broker',
  WrongPrice: 'Wrong rent or details',
  AlreadyRented: 'Already rented',
  AskedAdvance: 'Asked for money before a visit',
  Other: 'Something else',
}

export function ListingReports({ onUnpublish, busy }: { onUnpublish: (propertyId: string) => void; busy: boolean }) {
  const queryClient = useQueryClient()
  const { data } = useQuery<ReportedListing[]>({
    queryKey: ['listing-reports'],
    queryFn: async () => (await apiClient.get('/admin/property-moderation/reports')).data ?? [],
    retry: false,
  })
  const close = useMutation({
    mutationFn: (id: string) => apiClient.post(`/admin/property-moderation/reports/${id}/close`),
    onSuccess: () => toast.success('Reports closed.'),
    onError: () => toast.error('Could not close the reports.'),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['listing-reports'] }),
  })
  if (!Array.isArray(data) || data.length === 0) return null

  return (
    <section className="rounded-2xl border border-rose-200 bg-rose-50 p-5">
      <h2 className="flex items-center gap-2 text-sm font-bold text-slate-900">
        <Flag className="h-4 w-4 text-rose-600" /> Reported by users ({data.length})
      </h2>
      <ul className="mt-3 max-h-96 divide-y divide-rose-200 overflow-y-auto pr-2">
        {data.map((item) => (
          <li key={item.propertyId} className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900">
                {item.title} ({item.count} {item.count === 1 ? 'person' : 'people'})
              </p>
              <p className="text-xs text-slate-600">
                {item.ownerName}, {item.area}, {item.city}
              </p>
              <p className="mt-1 text-xs font-semibold text-rose-800">{item.reasons.map((r) => REASONS[r] ?? r).join(', ')}</p>
              {item.details.map((text, i) => (
                <p key={i} className="break-words text-xs text-slate-700">{text}</p>
              ))}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <Button variant="secondary" size="sm" disabled={close.isPending} onClick={() => close.mutate(item.propertyId)}>
                Close, listing is fine
              </Button>
              {item.isApproved ? (
                <Button variant="danger" size="sm" disabled={busy} onClick={() => onUnpublish(item.propertyId)}>
                  Unpublish
                </Button>
              ) : (
                <span className="text-xs font-semibold text-slate-600">Not public</span>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
