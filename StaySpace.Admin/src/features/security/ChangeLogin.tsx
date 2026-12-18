import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { UserRoundCog } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAdminAuthStore } from '../../store/adminAuthStore'
import apiClient from '../../lib/apiClient'

const URL = '/admin/security/login'
const BN: Record<string, string> = {
  'The current password is not right.': 'এখনকার পাসওয়ার্ড ঠিক নেই।',
  'The code from your authenticator app is not right.': 'অ্যাপের কোড ঠিক নেই।',
  'Please enter a valid email address.': 'সঠিক ইমেইল লিখুন।',
  'The new password needs at least 12 characters.': 'নতুন পাসওয়ার্ডে কমপক্ষে ১২টি অক্ষর লাগবে।',
  'The new password must differ from the current one.': 'নতুন পাসওয়ার্ড আগেরটির মতো হতে পারবে না।',
  'Another account already uses this email address.': 'এই ইমেইলে অন্য একটি অ্যাকাউন্ট আছে। অন্য ইমেইল দিন।',
}

/** Changes the administrator's own address and password, then asks for a fresh sign-in. */
export function ChangeLogin({ isBn, needsCode }: { isBn: boolean; needsCode: boolean }) {
  const clearAuth = useAdminAuthStore((s) => s.clearAuth)
  const [form, setForm] = useState({ currentPassword: '', email: '', newPassword: '', again: '', code: '' })
  const set = (name: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [name]: e.target.value }))
  const { data } = useQuery<{ email: string }>({ queryKey: ['admin-login'], queryFn: async () => (await apiClient.get(URL)).data })

  const save = useMutation({
    mutationFn: () => apiClient.put(URL, { currentPassword: form.currentPassword, email: form.email, newPassword: form.newPassword, code: form.code || undefined }),
    onSuccess: () => {
      toast.success(isBn ? 'বদলে গেছে। নতুন ইমেইল ও পাসওয়ার্ড দিয়ে ঢুকুন।' : 'Changed. Sign in with the new email and password.', { duration: 8000 })
      clearAuth()
    },
    onError: (e: any) => {
      const text = e?.response?.data?.message || 'Could not reach the server.'
      toast.error(isBn ? BN[text] ?? 'বদলানো যায়নি। আবার চেষ্টা করুন।' : text, { duration: 6000 })
    },
  })
  const differs = form.again !== '' && form.again !== form.newPassword
  const ready = form.currentPassword && form.email.trim() && form.newPassword.length >= 12 && form.again === form.newPassword && (!needsCode || form.code.length === 6)

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6">
      <h2 className="flex items-center gap-2 font-bold text-slate-900">
        <UserRoundCog className="h-5 w-5 text-indigo-600" /> {isBn ? 'ইমেইল ও পাসওয়ার্ড বদলান' : 'Change email and password'}
      </h2>
      {data && (
        <p className="mt-2 text-sm text-slate-600">
          {isBn ? 'এখনকার ইমেইল: ' : 'Current email: '}
          <strong className="text-slate-900">{data.email}</strong>
        </p>
      )}
      <form
        className="mt-4 flex max-w-sm flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          save.mutate()
        }}
      >
        <Input id="login-current" type="password" autoComplete="current-password" maxLength={128} label={isBn ? 'এখনকার পাসওয়ার্ড' : 'Current password'} value={form.currentPassword} onChange={set('currentPassword')} />
        <Input id="login-email" type="email" autoComplete="username" maxLength={150} label={isBn ? 'নতুন ইমেইল' : 'New email'} value={form.email} onChange={set('email')} />
        <Input id="login-new" type="password" autoComplete="new-password" maxLength={128} label={isBn ? 'নতুন পাসওয়ার্ড (কমপক্ষে ১২ অক্ষর)' : 'New password (at least 12 characters)'} value={form.newPassword} onChange={set('newPassword')} />
        <Input id="login-again" type="password" autoComplete="new-password" maxLength={128} label={isBn ? 'নতুন পাসওয়ার্ড আবার লিখুন' : 'New password again'} value={form.again} onChange={set('again')} error={differs ? (isBn ? 'দুই পাসওয়ার্ড মিলছে না।' : 'The two passwords differ.') : undefined} />
        {needsCode && <Input id="login-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} label={isBn ? 'অ্যাপের ৬ সংখ্যার কোড' : 'Six-digit code from the app'} value={form.code} onChange={set('code')} />}
        <Button type="submit" disabled={!ready || save.isPending}>
          {isBn ? 'বদলান' : 'Change'}
        </Button>
      </form>
    </section>
  )
}
