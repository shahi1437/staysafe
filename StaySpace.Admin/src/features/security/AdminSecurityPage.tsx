import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import QRCode from 'qrcode'
import toast from 'react-hot-toast'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { useAdminUiStore } from '../../store/adminUiStore'
import apiClient from '../../lib/apiClient'
import { ChangeLogin } from './ChangeLogin'

const BASE = '/admin/security/two-factor'
const message = (err: any) => err?.response?.data?.message || 'Could not reach the server.'

/** The administrator's second step at sign-in: a six-digit code from an app such as Google Authenticator. */
export default function AdminSecurityPage() {
  const { lang } = useAdminUiStore()
  const isBn = lang === 'bn'
  const queryClient = useQueryClient()
  const [setup, setSetup] = useState<{ secret: string; image: string } | null>(null)
  const [code, setCode] = useState('')

  const { data, isLoading, isError } = useQuery<{ enabled: boolean }>({
    queryKey: ['two-factor'],
    queryFn: async () => (await apiClient.get(BASE)).data,
  })
  const begin = useMutation({
    mutationFn: async () => {
      const { secret, uri } = (await apiClient.post(`${BASE}/setup`)).data
      return { secret, image: await QRCode.toDataURL(uri, { width: 220, margin: 1 }) }
    },
    onSuccess: setSetup,
    onError: (e) => toast.error(message(e)),
  })
  const save = useMutation({
    mutationFn: (enable: boolean) => apiClient.post(`${BASE}/${enable ? 'enable' : 'disable'}`, enable ? { secret: setup?.secret, code } : { code }),
    onSuccess: (_, enable) => {
      toast.success(enable ? (isBn ? 'দুই ধাপের সাইন ইন চালু হয়েছে।' : 'Two-step sign-in is on.') : isBn ? 'দুই ধাপের সাইন ইন বন্ধ হয়েছে।' : 'Two-step sign-in is off.')
      setSetup(null)
      setCode('')
      void queryClient.invalidateQueries({ queryKey: ['two-factor'] })
    },
    onError: (e) => toast.error(message(e)),
  })

  const codeForm = (enable: boolean) => (
    <form
      className="mt-4 flex max-w-xs flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        save.mutate(enable)
      }}
    >
      <Input
        label={isBn ? 'অ্যাপের ৬ সংখ্যার কোড' : 'Six-digit code from the app'}
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        value={code}
        onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
      />
      <Button type="submit" variant={enable ? 'primary' : 'danger'} disabled={code.length !== 6 || save.isPending}>
        {enable ? (isBn ? 'চালু করুন' : 'Turn on') : isBn ? 'বন্ধ করুন' : 'Turn off'}
      </Button>
    </form>
  )

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">{isBn ? 'অ্যাকাউন্টের নিরাপত্তা' : 'Account security'}</h1>
        <p className="mt-1 text-sm text-slate-600">
          {isBn ? 'এই প্যানেলে সবার NID দেখা যায়। তাই শুধু পাসওয়ার্ডের ওপর ভরসা করবেন না।' : "This panel opens everyone's NID, so a password alone is not enough."}
        </p>
      </div>
      <ChangeLogin isBn={isBn} needsCode={data?.enabled ?? false} />
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 font-bold text-slate-900">
            <KeyRound className="h-5 w-5 text-indigo-600" /> {isBn ? 'দুই ধাপের সাইন ইন' : 'Two-step sign-in'}
          </h2>
          {data && <Badge variant={data.enabled ? 'success' : 'warning'}>{data.enabled ? (isBn ? 'চালু' : 'On') : isBn ? 'বন্ধ' : 'Off'}</Badge>}
        </div>
        {isLoading ? (
          <p className="mt-4 text-sm text-slate-600">{isBn ? 'লোড হচ্ছে' : 'Loading'}</p>
        ) : isError || !data ? (
          <p className="mt-4 text-sm text-rose-700">{isBn ? 'তথ্য আনা যায়নি। আবার চেষ্টা করুন।' : 'Could not load this. Try again.'}</p>
        ) : data.enabled ? (
          <>
            <p className="mt-3 text-sm text-slate-600">{isBn ? 'বন্ধ করতে অ্যাপের এখনকার কোড দিন।' : 'To turn it off, enter the current code.'}</p>
            {codeForm(false)}
          </>
        ) : setup ? (
          <>
            <p className="mt-3 text-sm text-slate-600">{isBn ? 'Google Authenticator বা একই ধরনের অ্যাপে QR কোডটি স্ক্যান করুন।' : 'Scan this with Google Authenticator or a similar app.'}</p>
            <img src={setup.image} alt="QR" width={220} height={220} className="mt-4 rounded-lg border border-slate-200" />
            <p className="mt-3 text-sm text-slate-600">
              {isBn ? 'স্ক্যান না হলে এটি লিখুন:' : 'Or type this key:'} <code className="select-all break-all font-semibold text-slate-900">{setup.secret}</code>
            </p>
            <p className="mt-2 text-sm text-amber-800">{isBn ? 'ফোন হারালে কাজে লাগবে, তাই কী-টি নিরাপদ জায়গায় লিখে রাখুন।' : 'Write the key down somewhere safe in case you lose the phone.'}</p>
            {codeForm(true)}
          </>
        ) : (
          <Button className="mt-4" disabled={begin.isPending} onClick={() => begin.mutate()}>
            <ShieldCheck className="h-4 w-4" /> {isBn ? 'চালু করা শুরু করুন' : 'Set it up'}
          </Button>
        )}
      </section>
    </div>
  )
}
