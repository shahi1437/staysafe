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
  'Enter the 6-digit verification code.': 'ইমেইলের ৬ সংখ্যার কোড লিখুন।',
  'Verification code expired or not found. Please request a new code.': 'কোডের মেয়াদ শেষ। নতুন কোড পাঠান।',
  'Too many incorrect OTP attempts. Please request a new verification code.': 'অনেকবার ভুল হয়েছে। নতুন কোড পাঠান।',
  'The verification email could not be sent right now. Please try again in a few minutes.': 'কোডের ইমেইল পাঠানো যায়নি। কয়েক মিনিট পর আবার চেষ্টা করুন।',
  'Another account already uses this email address.': 'এই ইমেইলে অন্য একটি অ্যাকাউন্ট আছে। অন্য ইমেইল দিন।',
}

/** Changes the administrator's own address and password, then asks for a fresh sign-in. */
export function ChangeLogin({ isBn, needsCode }: { isBn: boolean; needsCode: boolean }) {
  const clearAuth = useAdminAuthStore((s) => s.clearAuth)
  const [form, setForm] = useState({ currentPassword: '', email: '', newPassword: '', again: '', emailCode: '', code: '' })
  const [sentTo, setSentTo] = useState('')
  const set = (name: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [name]: e.target.value }))
  const { data } = useQuery<{ email: string }>({ queryKey: ['admin-login'], queryFn: async () => (await apiClient.get(URL)).data })

  const fail = (e: any) => {
    const text: string = e?.response?.data?.message || 'Could not reach the server.'
    const wait = text.match(/^Please wait (\d+)s/)
    const bn = wait ? `${wait[1]} সেকেন্ড পর আবার কোড পাঠান।` : text.startsWith('Invalid verification code') ? 'কোড মেলেনি। আবার দেখে লিখুন।' : BN[text]
    toast.error(isBn ? bn ?? 'বদলানো যায়নি। আবার চেষ্টা করুন।' : text, { duration: 6000 })
  }
  const send = useMutation({
    mutationFn: () => apiClient.post(`${URL}/code`, { currentPassword: form.currentPassword, email: form.email }),
    onSuccess: () => {
      setSentTo(form.email.trim())
      toast.success(isBn ? 'কোড পাঠানো হয়েছে।' : 'Code sent.')
    },
    onError: fail,
  })
  const save = useMutation({
    mutationFn: () => apiClient.put(URL, { currentPassword: form.currentPassword, email: form.email, newPassword: form.newPassword, emailCode: form.emailCode, code: form.code || undefined }),
    onSuccess: () => {
      toast.success(isBn ? 'বদলে গেছে। নতুন ইমেইল ও পাসওয়ার্ড দিয়ে ঢুকুন।' : 'Changed. Sign in with the new email and password.', { duration: 8000 })
      clearAuth()
    },
    onError: fail,
  })
  const differs = form.again !== '' && form.again !== form.newPassword
  const codeSent = sentTo !== '' && sentTo === form.email.trim()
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
          if (codeSent) save.mutate()
          else send.mutate()
        }}
      >
        <Input id="login-current" type="password" autoComplete="current-password" maxLength={128} label={isBn ? 'এখনকার পাসওয়ার্ড' : 'Current password'} value={form.currentPassword} onChange={set('currentPassword')} />
        <Input id="login-email" type="email" autoComplete="username" maxLength={150} label={isBn ? 'নতুন ইমেইল' : 'New email'} value={form.email} onChange={set('email')} />
        <Input id="login-new" type="password" autoComplete="new-password" maxLength={128} label={isBn ? 'নতুন পাসওয়ার্ড (কমপক্ষে ১২ অক্ষর)' : 'New password (at least 12 characters)'} value={form.newPassword} onChange={set('newPassword')} />
        <Input id="login-again" type="password" autoComplete="new-password" maxLength={128} label={isBn ? 'নতুন পাসওয়ার্ড আবার লিখুন' : 'New password again'} value={form.again} onChange={set('again')} error={differs ? (isBn ? 'দুই পাসওয়ার্ড মিলছে না।' : 'The two passwords differ.') : undefined} />
        {needsCode && <Input id="login-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} label={isBn ? 'অ্যাপের ৬ সংখ্যার কোড' : 'Six-digit code from the app'} value={form.code} onChange={set('code')} />}
        {codeSent && (
          <>
            <p className="text-sm text-slate-700" role="status">
              {isBn ? `${sentTo} ঠিকানায় ৬ সংখ্যার কোড গেছে। Spam ফোল্ডারও দেখুন।` : `A six-digit code went to ${sentTo}. Check the spam folder too.`}
            </p>
            <Input id="login-email-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} label={isBn ? 'ইমেইলের কোড' : 'Code from the email'} value={form.emailCode} onChange={set('emailCode')} />
          </>
        )}
        <Button type="submit" disabled={!ready || save.isPending || send.isPending || (codeSent && form.emailCode.length !== 6)}>
          {codeSent ? (isBn ? 'বদলান' : 'Change') : isBn ? 'নতুন ইমেইলে কোড পাঠান' : 'Send a code to the new email'}
        </Button>
        {codeSent && (
          <button type="button" className="self-start text-sm font-semibold text-indigo-700 hover:underline cursor-pointer" disabled={send.isPending} onClick={() => send.mutate()}>
            {isBn ? 'আবার কোড পাঠান' : 'Send the code again'}
          </button>
        )}
      </form>
    </section>
  )
}
