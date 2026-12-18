import { useState } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAdminUiStore } from '../../store/adminUiStore'
import apiClient from '../../lib/apiClient'

interface Row {
  id: string
  fullName: string
  email: string
  role: string
  success: boolean
  device: string
  network: string
  at: string
}
interface Result {
  items: Row[]
  totalCount: number
  totalPages: number
  peopleToday: number
  failedToday: number
}
const ROLES: Record<string, [string, string]> = {
  '': ['সবাই', 'Everyone'],
  SuperAdmin: ['অ্যাডমিন', 'Admins'],
  Owner: ['মালিক', 'Owners'],
  Tenant: ['ভাড়াটিয়া', 'Tenants'],
  Seeker: ['বাসা খুঁজছেন', 'Seekers'],
  Police: ['পুলিশ', 'Police'],
  Failed: ['ব্যর্থ চেষ্টা', 'Failed tries'],
}

/** Who signed in, when and from what. Failed tries are kept for the admin and police sign-in. */
export default function SignInsPage() {
  const isBn = useAdminUiStore((s) => s.lang) === 'bn'
  const [page, setPage] = useState(1)
  const [role, setRole] = useState('')
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const num = (n: number) => n.toLocaleString(isBn ? 'bn-BD' : 'en-GB')

  const { data, isLoading, isError } = useQuery<Result>({
    queryKey: ['sign-ins', page, role, search],
    queryFn: async () => (await apiClient.get('/admin/sign-ins', { params: { page, pageSize: 20, role: role || undefined, search: search || undefined } })).data,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
  })

  return (
    <div className="space-y-5">
      <div className="grid max-w-xl grid-cols-2 gap-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-2xl font-bold text-slate-900">{data ? num(data.peopleToday) : '-'}</p>
          <p className="text-sm text-slate-600">{isBn ? 'জন আজ লগইন করেছেন' : 'people signed in today'}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className={`text-2xl font-bold ${data?.failedToday ? 'text-rose-700' : 'text-slate-900'}`}>{data ? num(data.failedToday) : '-'}</p>
          <p className="text-sm text-slate-600">{isBn ? 'বার আজ অ্যাডমিন বা পুলিশ লগইনে ভুল হয়েছে' : 'failed admin or police tries today'}</p>
        </div>
      </div>

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          setSearch(typed.trim())
          setPage(1)
        }}
      >
        <div className="min-w-52 flex-1">
          <Input id="sign-in-search" label={isBn ? 'নাম বা ইমেইল' : 'Name or email'} value={typed} onChange={(e) => setTyped(e.target.value)} />
        </div>
        <label className="flex flex-col gap-1 text-sm font-medium text-slate-700">
          {isBn ? 'কারা' : 'Who'}
          <select
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900"
            value={role}
            onChange={(e) => {
              setRole(e.target.value)
              setPage(1)
            }}
          >
            {Object.entries(ROLES).map(([value, [bn, en]]) => (
              <option key={value} value={value}>
                {isBn ? bn : en}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit">{isBn ? 'খুঁজুন' : 'Search'}</Button>
      </form>

      <section className="rounded-2xl border border-slate-200 bg-white">
        {isLoading ? (
          <p className="p-6 text-sm text-slate-600">{isBn ? 'লোড হচ্ছে' : 'Loading'}</p>
        ) : isError || !data ? (
          <p className="p-6 text-sm text-rose-700">{isBn ? 'তালিকা আনা যায়নি। পেজটি আবার খুলুন।' : 'Could not load the list. Open this page again.'}</p>
        ) : data.items.length === 0 ? (
          <p className="p-6 text-sm text-slate-600">{isBn ? 'এখানে দেখানোর মতো কোনো লগইন নেই।' : 'No sign-ins to show here.'}</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {data.items.map((r) => (
              <li key={r.id} className="flex flex-wrap items-start justify-between gap-x-6 gap-y-1 px-5 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">
                    {r.fullName || r.email}{' '}
                    <Badge variant={!r.success ? 'danger' : r.role === 'SuperAdmin' ? 'indigo' : 'neutral'}>
                      {!r.success ? (isBn ? 'ঢুকতে পারেনি' : 'Refused') : (ROLES[r.role]?.[isBn ? 0 : 1] ?? r.role)}
                    </Badge>
                  </p>
                  {r.fullName && <p className="break-all text-sm text-slate-600">{r.email}</p>}
                </div>
                <div className="text-sm text-slate-600 sm:text-right">
                  <p className="font-medium text-slate-800">
                    {new Date(r.at.endsWith('Z') ? r.at : `${r.at}Z`).toLocaleString(isBn ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                  </p>
                  <p className="text-xs">{[r.device, r.network].filter(Boolean).join(' · ')}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {data && data.totalPages > 1 && (
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <Button variant="secondary" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
            {isBn ? 'আগের' : 'Previous'}
          </Button>
          {num(page)} / {num(data.totalPages)}
          <Button variant="secondary" size="sm" disabled={page >= data.totalPages} onClick={() => setPage((p) => p + 1)}>
            {isBn ? 'পরের' : 'Next'}
          </Button>
        </div>
      )}
      <p className="text-xs text-slate-500">{isBn ? 'লগইনের তথ্য ৯০ দিন থাকে, তারপর নিজে মুছে যায়।' : 'Sign-ins are kept for 90 days and then deleted.'}</p>
    </div>
  )
}
