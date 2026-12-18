import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { MapPinned } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAdminUiStore } from '../../store/adminUiStore'
import apiClient from '../../lib/apiClient'

const URL = '/admin/map-key'

function explain(status: string, isBn: boolean): string {
  switch (status) {
    case 'ok':
      return isBn ? 'Barikoi কাজ করছে। আর কিছু করতে হবে না।' : 'Barikoi is working. Nothing else to do.'
    case 'none':
      return isBn ? 'এখনো key দেওয়া হয়নি। আপাতত ফ্রি ম্যাপ চলছে।' : 'No key yet. The free map is used for now.'
    case 'invalid':
      return isBn ? 'Barikoi বলছে key-টি ভুল, তাই সেভ হয়নি। Dashboard থেকে আবার কপি করুন।' : 'Barikoi says this key is wrong, so it was not saved. Copy it again from the dashboard.'
    case 'quota':
      return isBn ? 'Key সেভ আছে, কিন্তু Barikoi-র ফ্রি লিমিট শেষ। আপাতত ফ্রি ম্যাপ চলছে।' : 'The key is saved, but its free limit is used up. The free map is used for now.'
    case 'unreachable':
      return isBn ? 'Key সেভ আছে, কিন্তু সার্ভার থেকে Barikoi পর্যন্ত পৌঁছানো যাচ্ছে না। একটু পরে আবার দেখুন।' : 'The key is saved, but the server cannot reach Barikoi. Look again later.'
    default:
      return isBn ? `Key সেভ আছে, কিন্তু Barikoi উত্তর দেয়নি (${status})।` : `The key is saved, but Barikoi did not answer (${status}).`
  }
}

/** One box for the key of the map service. The saved key is never shown again. */
export default function AdminMapPage() {
  const isBn = useAdminUiStore((s) => s.lang) === 'bn'
  const queryClient = useQueryClient()
  const [key, setKey] = useState('')
  const [refused, setRefused] = useState(false)
  const { data, isLoading, isError } = useQuery<{ status: string }>({
    queryKey: ['map-key'],
    queryFn: async () => (await apiClient.get(URL)).data,
    staleTime: 60_000,
    retry: false,
  })
  const save = useMutation({
    mutationFn: async () => (await apiClient.put<{ status: string }>(URL, { key })).data,
    onSuccess: (result) => {
      setRefused(result.status === 'invalid')
      if (result.status === 'invalid') return
      setKey('')
      queryClient.setQueryData(['map-key'], result)
      toast.success(isBn ? 'সেভ হয়েছে।' : 'Saved.')
    },
    onError: (e: any) =>
      toast.error(
        e?.response?.data?.message === 'Only the main administrator can do this.'
          ? isBn ? 'শুধু মূল অ্যাডমিন key বদলাতে পারেন।' : e.response.data.message
          : isBn ? 'সেভ হয়নি। আবার চেষ্টা করুন।' : 'Not saved. Try again.',
      ),
  })

  return (
    <section className="max-w-2xl rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="flex items-center gap-2 text-lg font-bold text-slate-900">
          <MapPinned className="h-5 w-5 text-indigo-600" /> {isBn ? 'ম্যাপের key (Barikoi)' : 'Map key (Barikoi)'}
        </h1>
        {data && <Badge variant={data.status === 'ok' ? 'success' : 'warning'}>{data.status === 'ok' ? (isBn ? 'চালু' : 'On') : isBn ? 'চালু নেই' : 'Not on'}</Badge>}
      </div>
      <p className="mt-3 text-sm text-slate-700" role="status">
        {isLoading ? (isBn ? 'দেখা হচ্ছে' : 'Checking') : isError || !data ? (isBn ? 'অবস্থা জানা যায়নি। পেজটি আবার খুলুন।' : 'Could not check. Open this page again.') : explain(data.status, isBn)}
      </p>
      <form
        className="mt-5 flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate()
        }}
      >
        <Input
          id="map-key"
          type="password"
          autoComplete="off"
          maxLength={300}
          label={data?.status && data.status !== 'none' ? (isBn ? 'নতুন key দিতে চাইলে' : 'Replace the key') : isBn ? 'Key এখানে পেস্ট করুন' : 'Paste the key here'}
          value={key}
          error={refused ? explain('invalid', isBn) : undefined}
          onChange={(e) => {
            setRefused(false)
            setKey(e.target.value)
          }}
        />
        <Button type="submit" disabled={!key.trim() || save.isPending}>
          {save.isPending ? (isBn ? 'যাচাই হচ্ছে' : 'Checking') : isBn ? 'সেভ করুন' : 'Save'}
        </Button>
      </form>
      <p className="mt-4 text-xs text-slate-500">{isBn ? 'Key লুকিয়ে রাখা হয়। সেভ করার পর এটি আর কোথাও দেখা যায় না।' : 'The key is stored encrypted and is never shown again.'}</p>
    </section>
  )
}
