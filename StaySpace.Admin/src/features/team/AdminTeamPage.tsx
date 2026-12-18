import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { UserPlus } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAdminUiStore } from '../../store/adminUiStore'
import apiClient from '../../lib/apiClient'

interface Member {
  id: string
  fullName: string
  email: string
  isActive: boolean
  lastSignIn: string | null
}
const URL = '/admin/team'
const MAIN_ONLY = 'Only the main administrator can do this.'
const BN: Record<string, string> = {
  [MAIN_ONLY]: 'শুধু মূল অ্যাডমিন এই কাজ করতে পারেন।',
  'First change your own email in Account Security. The sign-in codes are sent there.': 'আগে "অ্যাকাউন্টের নিরাপত্তা" পেজে নিজের আসল ইমেইল দিন। লগইনের কোড সেখানেই যাবে।',
  'Please enter the name.': 'নাম লিখুন।',
  'Please enter a valid email address.': 'সঠিক ইমেইল লিখুন।',
  'The new password needs at least 12 characters.': 'পাসওয়ার্ডে কমপক্ষে ১২টি অক্ষর লাগবে।',
  'Another account already uses this email address.': 'এই ইমেইলে আগে থেকেই একটি অ্যাকাউন্ট আছে। অন্য ইমেইল দিন।',
}
const EMPTY = { fullName: '', email: '', password: '' }

/** The main administrator adds others here. Each of their sign-ins needs a code that goes to the main administrator. */
export default function AdminTeamPage() {
  const isBn = useAdminUiStore((s) => s.lang) === 'bn'
  const queryClient = useQueryClient()
  const [form, setForm] = useState(EMPTY)
  const [removing, setRemoving] = useState<string | null>(null)
  const set = (name: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [name]: e.target.value }))
  const message = (e: any) => {
    const text: string = e?.response?.data?.message || 'Could not reach the server.'
    return isBn ? BN[text] ?? 'কাজটি হয়নি। আবার চেষ্টা করুন।' : text
  }

  const { data, isLoading, error } = useQuery<Member[]>({ queryKey: ['admin-team'], queryFn: async () => (await apiClient.get(URL)).data, retry: false })
  const add = useMutation({
    mutationFn: async () => (await apiClient.post<Member[]>(URL, form)).data,
    onSuccess: (rows) => {
      queryClient.setQueryData(['admin-team'], rows)
      setForm(EMPTY)
      toast.success(isBn ? 'যোগ হয়েছে। ইমেইল আর পাসওয়ার্ড তাঁকে জানিয়ে দিন।' : 'Added. Tell them their email and password.', { duration: 7000 })
    },
    onError: (e) => toast.error(message(e), { duration: 7000 }),
  })
  const remove = useMutation({
    mutationFn: async (id: string) => (await apiClient.delete<Member[]>(`${URL}/${id}`)).data,
    onSuccess: (rows) => {
      queryClient.setQueryData(['admin-team'], rows)
      setRemoving(null)
      toast.success(isBn ? 'বাদ দেওয়া হয়েছে।' : 'Removed.')
    },
    onError: (e) => toast.error(message(e)),
  })

  if (isLoading) return <p className="text-sm text-slate-600">{isBn ? 'লোড হচ্ছে' : 'Loading'}</p>
  if (error || !data) return <p className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-700">{message(error)}</p>

  return (
    <div className="max-w-2xl space-y-6">
      <p className="text-sm text-slate-700">
        {isBn
          ? 'আপনি মূল অ্যাডমিন। এখানে যাঁকে যোগ করবেন, তিনি লগইন করতে গেলে প্রতিবার আপনার ইমেইলে একটি কোড আসবে। আপনি কোডটি দিলে তবেই তিনি ঢুকতে পারবেন। তিনি সবার NID-সহ পুরো প্যানেল দেখতে পাবেন, তাই শুধু বিশ্বস্ত কাউকে যোগ করুন।'
          : 'You are the main administrator. Each time someone added here signs in, a code goes to your email, and they get in only if you give it to them. They see the whole panel, including NIDs, so add only people you trust.'}
      </p>

      <form
        className="rounded-2xl border border-slate-200 bg-white p-6"
        onSubmit={(e) => {
          e.preventDefault()
          add.mutate()
        }}
      >
        <h1 className="flex items-center gap-2 font-bold text-slate-900">
          <UserPlus className="h-5 w-5 text-indigo-600" /> {isBn ? 'নতুন অ্যাডমিন যোগ করুন' : 'Add an administrator'}
        </h1>
        <div className="mt-4 flex max-w-sm flex-col gap-3">
          <Input id="team-name" autoComplete="off" maxLength={100} label={isBn ? 'নাম' : 'Name'} value={form.fullName} onChange={set('fullName')} />
          <Input id="team-email" type="email" autoComplete="off" maxLength={150} label={isBn ? 'ইমেইল' : 'Email'} value={form.email} onChange={set('email')} />
          <Input id="team-password" type="password" autoComplete="new-password" maxLength={128} label={isBn ? 'তাঁর পাসওয়ার্ড (কমপক্ষে ১২ অক্ষর)' : 'Their password (at least 12 characters)'} value={form.password} onChange={set('password')} />
          <Button type="submit" disabled={!form.fullName.trim() || !form.email.trim() || form.password.length < 12 || add.isPending}>
            {isBn ? 'যোগ করুন' : 'Add'}
          </Button>
        </div>
      </form>

      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <h2 className="font-bold text-slate-900">{isBn ? 'আপনার যোগ করা অ্যাডমিন' : 'Administrators you added'}</h2>
        {data.length === 0 ? (
          <p className="mt-3 text-sm text-slate-600">{isBn ? 'এখনো কেউ নেই।' : 'Nobody yet.'}</p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100">
            {data.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900">
                    {m.fullName} {!m.isActive && <Badge variant="warning">{isBn ? 'বাদ দেওয়া' : 'Removed'}</Badge>}
                  </p>
                  <p className="break-all text-sm text-slate-600">{m.email}</p>
                  <p className="text-xs text-slate-500">
                    {m.lastSignIn
                      ? `${isBn ? 'শেষ ঢুকেছেন: ' : 'Last sign-in: '}${new Date(m.lastSignIn.endsWith('Z') ? m.lastSignIn : `${m.lastSignIn}Z`).toLocaleString(isBn ? 'bn-BD' : 'en-GB')}`
                      : isBn ? 'এখনো ঢোকেননি' : 'Has not signed in yet'}
                  </p>
                </div>
                {m.isActive &&
                  (removing === m.id ? (
                    <div className="flex gap-2">
                      <Button type="button" variant="danger" disabled={remove.isPending} onClick={() => remove.mutate(m.id)}>
                        {isBn ? 'হ্যাঁ, বাদ দিন' : 'Yes, remove'}
                      </Button>
                      <button type="button" className="px-2 text-sm font-semibold text-slate-600 cursor-pointer" onClick={() => setRemoving(null)}>
                        {isBn ? 'থাক' : 'Keep'}
                      </button>
                    </div>
                  ) : (
                    <button type="button" className="text-sm font-semibold text-rose-700 hover:underline cursor-pointer" onClick={() => setRemoving(m.id)}>
                      {isBn ? 'বাদ দিন' : 'Remove'}
                    </button>
                  ))}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-xs text-slate-500">{isBn ? 'বাদ দেওয়া কাউকে ফেরাতে একই ইমেইল দিয়ে আবার যোগ করুন।' : 'To bring someone back, add the same email again.'}</p>
      </section>
    </div>
  )
}
