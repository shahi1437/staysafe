import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { ShieldCheck, Shield, BadgeCheck } from 'lucide-react'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { AdminPreferencesBar } from '../../components/ui/AdminPreferencesBar'
import { useAdminAuthStore } from '../../store/adminAuthStore'
import { useAdminUiStore } from '../../store/adminUiStore'
import apiClient from '../../lib/apiClient'

const schema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  code: z.string().optional(),
  ownerCode: z.string().optional(),
  emailCode: z.string().optional(),
})

type FormValues = z.infer<typeof schema>

export default function AdminLoginPage() {
  const navigate = useNavigate()
  // Shown only after the server says this account has two-step sign-in.
  const [needsCode, setNeedsCode] = useState(false)
  // Shown to added administrators: the main administrator has received a code.
  const [needsOwner, setNeedsOwner] = useState(false)
  // Police officers and the main administrator get a code in their own mailbox.
  const [needsEmail, setNeedsEmail] = useState(false)
  // The server offered the mailbox, so the app's code is only the other way in.
  const [mailOffered, setMailOffered] = useState(false)
  const [searchParams] = useSearchParams()
  const { setAuth } = useAdminAuthStore()
  const { lang } = useAdminUiStore()
  const [actor, setActor] = useState<'SuperAdmin' | 'Police'>(
    searchParams.get('actor') === 'police' ? 'Police' : 'SuperAdmin',
  )

  useEffect(() => {
    if (searchParams.get('actor') === 'police') {
      setActor('Police')
    }
  }, [searchParams])

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  function choose(next: 'SuperAdmin' | 'Police') {
    if (next === actor) return
    setActor(next)
    setNeedsCode(false)
    setNeedsOwner(false)
    setNeedsEmail(false)
    setMailOffered(false)
    setValue('code', '')
    setValue('ownerCode', '')
    setValue('emailCode', '')
  }

  async function onSubmit(data: FormValues) {
    try {
      const endpoint = actor === 'Police' ? '/police/auth/login' : '/admin/auth/login'
      const response = await apiClient.post(endpoint, data)
      const resData = response.data?.data ?? response.data
      const user = resData.user || resData.admin
      const token = resData.token
      if (!user || !token) {
        toast.error('Authentication response was incomplete.')
        return
      }
      setAuth(user, token)
      toast.success(
        user.role === 'Police'
          ? 'Police Officer console unlocked.'
          : 'Super Admin signed in successfully!',
      )
      navigate(user.role === 'Police' ? '/police' : '/admin')
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Invalid credentials or server unavailable.'
      if (msg === 'TWO_FACTOR_REQUIRED') {
        setNeedsCode(true)
        setNeedsEmail(false)
        setValue('emailCode', '')
        toast(lang === 'bn' ? 'অ্যাপের ৬ সংখ্যার কোড দিন।' : 'Enter the six-digit code from your app.')
        return
      }
      if (msg === 'OWNER_CODE_REQUIRED') {
        setNeedsOwner(true)
        return
      }
      if (msg === 'EMAIL_CODE_REQUIRED') {
        setNeedsEmail(true)
        setMailOffered(true)
        setNeedsCode(false)
        setValue('code', '')
        return
      }
      const bn: Record<string, string> = {
        'This officer account has no working email. Ask the administrator to set one.': 'এই অ্যাকাউন্টে কোনো সচল ইমেইল নেই। অ্যাডমিনকে আসল ইমেইল বসাতে বলুন।',
        'The verification email could not be sent right now. Please try again in a few minutes.': 'কোডের ইমেইল পাঠানো যায়নি। কয়েক মিনিট পর আবার চেষ্টা করুন।',
        'Enter the 6-digit verification code.': '৬ সংখ্যার কোড লিখুন।',
        'Verification code expired or not found. Please request a new code.': 'কোডের মেয়াদ শেষ। নতুন কোড পাঠান।',
        'Too many incorrect OTP attempts. Please request a new verification code.': 'অনেকবার ভুল হয়েছে। নতুন কোড পাঠান।',
      }
      toast.error(lang === 'bn' ? bn[msg] ?? (msg.startsWith('Invalid verification code') ? 'কোড মেলেনি। আবার দেখে লিখুন।' : msg) : msg)
    }
  }

  return (
    <div className="flex min-h-screen">
      {/* Left Panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col items-center justify-center bg-slate-900 px-12">
        <div className="flex items-center gap-3 mb-6">
          {actor === 'Police' ? (
            <Shield className="h-12 w-12 text-indigo-400" />
          ) : (
            <ShieldCheck className="h-12 w-12 text-indigo-400" />
          )}
          <div>
            <h1 className="text-3xl font-bold text-white tracking-tight">StaySpace</h1>
            <p className="text-indigo-400 font-semibold tracking-widest text-sm uppercase">
              {actor === 'Police' ? 'Police Verification Portal' : 'Super Admin Portal'}
            </p>
          </div>
        </div>
        <p className="max-w-sm text-center text-slate-400 text-base leading-relaxed">
          {actor === 'Police'
            ? 'Dedicated law-enforcement verification console to inspect resident NID compliance, holding details, and audited verification logs.'
            : 'Platform governance workspace to verify property owners, provision Police Officers, moderate listings, and inspect audit logs.'}
        </p>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-1 items-center justify-center bg-white px-6 relative">
        <div className="absolute top-5 right-6">
          <AdminPreferencesBar compact />
        </div>
        <div className="w-full max-w-sm">
          {/* Role Switcher (2 Strict Actors: Super Admin vs Police Officer) */}
          <div className="mb-6 grid grid-cols-2 rounded-xl border border-slate-200 bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => choose('SuperAdmin')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                actor === 'SuperAdmin' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {lang === 'bn' ? 'সুপার অ্যাডমিন' : 'Super Admin'}
            </button>
            <button
              type="button"
              onClick={() => choose('Police')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-bold transition-all cursor-pointer ${
                actor === 'Police' ? 'bg-indigo-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <BadgeCheck className="h-3.5 w-3.5" />
              {lang === 'bn' ? 'পুলিশ কর্মকর্তা' : 'Police Officer'}
            </button>
          </div>

          <div className="mb-6">
            <h2 className="text-2xl font-bold text-slate-900">
              {actor === 'Police'
                ? lang === 'bn' ? 'পুলিশ ভেরিফিকেশন সাইন ইন' : 'Police Verification Sign In'
                : lang === 'bn' ? 'সুপার অ্যাডমিন সাইন ইন' : 'Super Admin Sign In'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {actor === 'Police'
                ? lang === 'bn'
                  ? 'শুধুমাত্র অ্যাডমিন কর্তৃক প্রদত্ত পুলিশ একাউন্টের মাধ্যমে প্রবেশযোগ্য'
                  : 'Accounts are issued by StaySpace Super Admin. Public signup is disabled.'
                : lang === 'bn'
                  ? 'শুধুমাত্র অনুমোদিত সুপার অ্যাডমিনের জন্য'
                  : 'Restricted access — authorised administrators only'}
            </p>
          </div>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <Input
              label={lang === 'bn' ? 'ইমেইল অ্যাড্রেস' : 'Email Address'}
              type="email"
              placeholder={actor === 'Police' ? 'officer@police.gov.bd' : 'admin@example.com'}
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label={lang === 'bn' ? 'পাসওয়ার্ড' : 'Password'}
              type="password"
              placeholder="••••••••"
              error={errors.password?.message}
              {...register('password')}
            />
            {needsCode && (
              <Input
                label={lang === 'bn' ? 'অ্যাপের ৬ সংখ্যার কোড' : 'Six-digit code'}
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                autoFocus
                {...register('code')}
              />
            )}
            {needsCode && mailOffered && (
              <button type="submit" className="self-start text-sm font-semibold text-indigo-700 hover:underline cursor-pointer" onClick={() => setValue('code', '')}>
                {lang === 'bn' ? 'ইমেইলে কোড পাঠান' : 'Email me a code instead'}
              </button>
            )}
            {needsEmail && (
              <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4">
                <p className="text-sm text-slate-700" role="status">
                  {lang === 'bn'
                    ? 'আপনার ইমেইলে ৬ সংখ্যার কোড গেছে। Spam ফোল্ডারও দেখুন। ১০ মিনিট চলবে।'
                    : 'A six-digit code went to your email. Check the spam folder too. It works for 10 minutes.'}
                </p>
                <Input id="email-code" label={lang === 'bn' ? 'ইমেইলের কোড' : 'Code from the email'} inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus {...register('emailCode')} />
                <button type="submit" className="text-sm font-semibold text-indigo-700 hover:underline cursor-pointer" onClick={() => setValue('emailCode', '')}>
                  {lang === 'bn' ? 'নতুন কোড পাঠান' : 'Send a new code'}
                </button>
                {actor === 'SuperAdmin' && (
                  <button
                    type="button"
                    className="block text-sm text-slate-600 hover:underline cursor-pointer"
                    onClick={() => {
                      setValue('emailCode', '')
                      setNeedsEmail(false)
                      setNeedsCode(true)
                    }}
                  >
                    {lang === 'bn' ? 'ইমেইল আসেনি? অ্যাপের কোড দিয়ে ঢুকুন' : 'No email? Use the code from your app'}
                  </button>
                )}
              </div>
            )}
            {needsOwner && actor === 'SuperAdmin' && (
              <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50 p-4">
                <p className="text-sm text-slate-700" role="status">
                  {lang === 'bn'
                    ? 'মূল অ্যাডমিনের ইমেইলে একটি কোড গেছে। তাঁর কাছ থেকে কোডটি নিয়ে এখানে লিখুন। ১০ মিনিট চলবে।'
                    : 'A code was emailed to the main administrator. Ask for it and enter it here. It works for 10 minutes.'}
                </p>
                <Input
                  id="owner-code"
                  label={lang === 'bn' ? 'মূল অ্যাডমিনের কোড' : 'Code from the main administrator'}
                  inputMode="numeric"
                  autoComplete="off"
                  maxLength={6}
                  autoFocus
                  {...register('ownerCode')}
                />
                <button
                  type="submit"
                  className="text-sm font-semibold text-indigo-700 hover:underline cursor-pointer"
                  onClick={() => setValue('ownerCode', '')}
                >
                  {lang === 'bn' ? 'নতুন কোড পাঠান' : 'Send a new code'}
                </button>
              </div>
            )}
            <Button type="submit" isLoading={isSubmitting} size="lg" className="mt-2 w-full">
              {lang === 'bn' ? 'সাইন ইন' : 'Sign In'}
            </Button>
          </form>
        </div>
      </div>
    </div>
  )
}
