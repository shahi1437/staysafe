import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { ShieldCheck, Globe, Sun, Moon, Sparkles } from 'lucide-react'
import { Input } from '../../components/ui/Input'
import { Button } from '../../components/ui/Button'
import { useAdminAuthStore } from '../../store/adminAuthStore'
import { useAdminUiStore } from '../../store/adminUiStore'
import apiClient from '../../lib/apiClient'

const schema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
})

type FormValues = z.infer<typeof schema>

export default function AdminLoginPage() {
  const navigate = useNavigate()
  const { setAuth } = useAdminAuthStore()
  const { lang, toggleLang, theme, setTheme } = useAdminUiStore()

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  async function onSubmit(data: FormValues) {
    try {
      const response = await apiClient.post('/admin/auth/login', data)
      const resData = response.data?.data ?? response.data
      const user = resData.user || resData.admin
      const token = resData.token
      if (!user || !token) {
        toast.error('Authentication response was incomplete.')
        return
      }
      setAuth(user, token)
      toast.success('Signed in successfully!')
      navigate('/admin')
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Invalid administrator credentials or server unavailable.'
      toast.error(msg)
    }
  }

  return (
    <div className="flex min-h-screen">
      {/* Left Panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col items-center justify-center bg-slate-900 px-12">
        <div className="flex items-center gap-3 mb-6">
          <ShieldCheck className="h-12 w-12 text-indigo-400" />
          <div>
            <h1 className="text-3xl font-bold text-white tracking-tight">StaySpace</h1>
            <p className="text-indigo-400 font-semibold tracking-widest text-sm uppercase">Admin Portal</p>
          </div>
        </div>
        <p className="max-w-sm text-center text-slate-400 text-base leading-relaxed">
          Platform Administration — manage property owners, KYC verifications, listings, subscriptions, and platform analytics from a single dashboard.
        </p>
        <div className="mt-12 grid grid-cols-2 gap-4 w-full max-w-sm">
          {[
            { label: 'Owners Registered', value: '1,240' },
            { label: 'Active Properties', value: '3,890' },
            { label: 'Active Tenants', value: '8,102' },
            { label: 'Monthly Revenue', value: '৳ 4.2M' },
          ].map(({ label, value }) => (
            <div key={label} className="rounded-lg bg-slate-800 p-4 text-center">
              <p className="text-xl font-bold text-indigo-400">{value}</p>
              <p className="mt-1 text-xs text-slate-400">{label}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Right Form Panel */}
      <div className="flex flex-1 items-center justify-center bg-white px-6 relative">
        <div className="absolute top-5 right-6 flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-700"
          >
            <Globe className="h-3.5 w-3.5 text-indigo-600" />
            {lang === 'bn' ? '🇧🇩 বাংলা' : '🇬🇧 EN'}
          </button>
          <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-0.5">
            {[
              { id: 'light' as const, icon: Sun },
              { id: 'dark' as const, icon: Moon },
              { id: 'custom' as const, icon: Sparkles },
            ].map(({ id, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTheme(id)}
                className={`rounded-md p-1 ${theme === id ? 'bg-indigo-600 text-white' : 'text-slate-600'}`}
              >
                <Icon className="h-3.5 w-3.5" />
              </button>
            ))}
          </div>
        </div>
        <div className="w-full max-w-sm">
          <div className="mb-8">
            <h2 className="text-2xl font-bold text-slate-900">
              {lang === 'bn' ? 'অ্যাডমিন সাইন ইন' : 'Admin Sign In'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {lang === 'bn' ? 'শুধুমাত্র অনুমোদিত সুপার অ্যাডমিনের জন্য' : 'Restricted access — authorised personnel only'}
            </p>
          </div>
          <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4">
            <Input
              label="Email Address"
              type="email"
              placeholder="admin@stayspace.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Password"
              type="password"
              placeholder="••••••••"
              error={errors.password?.message}
              {...register('password')}
            />
            <Button type="submit" isLoading={isSubmitting} size="lg" className="mt-2 w-full">
              Sign In
            </Button>
          </form>

          {/* Quick Demo Fill — Development Only (Never shipped in production bundle) */}
          {import.meta.env.DEV && (
            <div className="mt-6 rounded-xl bg-indigo-50/80 border border-indigo-100 p-4 text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-900 mb-2">
                🛡️ Local Dev Quick Fill
              </p>
              <button
                type="button"
                onClick={() => {
                  setValue('email', 'admin@stayspace.com')
                  setValue('password', 'Admin@12345')
                }}
                className="w-full py-2 px-3 rounded-lg bg-white border border-indigo-200 text-xs font-semibold text-indigo-700 shadow-xs hover:bg-indigo-50 transition-colors"
              >
                Auto-Fill Local Dev Admin
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
