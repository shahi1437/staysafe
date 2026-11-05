import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Edit2, X, CheckCircle, XCircle } from 'lucide-react'
import { Card, CardHeader, CardBody, CardFooter } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Badge } from '../../components/ui/Badge'
import { Table } from '../../components/ui/Table'
import apiClient from '../../lib/apiClient'
import type { SubscriptionPlan } from '../../types/admin.types'

const mockPlans: SubscriptionPlan[] = [
  { id: '1', name: 'Free', maxProperties: 1, maxRooms: 5, monthlyPrice: 0, platformCommissionPct: 10, isActive: true },
  { id: '2', name: 'Pro', maxProperties: 10, maxRooms: 50, monthlyPrice: 1500, platformCommissionPct: 7, isActive: true },
  { id: '3', name: 'Enterprise', maxProperties: 999, maxRooms: 9999, monthlyPrice: 5000, platformCommissionPct: 5, isActive: true },
]

const mockOwnerPlans = [
  { ownerName: 'Rashed Karim', email: 'rashed@mail.com', plan: 'Pro', since: '2026-09-01' },
  { ownerName: 'Fariha Noor', email: 'fariha@mail.com', plan: 'Free', since: '2026-10-15' },
  { ownerName: 'Sohel Rana', email: 'sohel@mail.com', plan: 'Enterprise', since: '2026-08-20' },
]

const planColors: Record<string, string> = { Free: 'neutral', Pro: 'indigo', Enterprise: 'success' }

const editSchema = z.object({
  monthlyPrice: z.number().min(0),
  maxProperties: z.number().min(1),
  maxRooms: z.number().min(1),
  platformCommissionPct: z.number().min(0).max(100),
})
interface EditForm {
  monthlyPrice: number;
  maxProperties: number;
  maxRooms: number;
  platformCommissionPct: number;
}

async function fetchPlans(): Promise<SubscriptionPlan[]> {
  try { return (await apiClient.get('/admin/subscription-plans')).data }
  catch { return mockPlans }
}

export default function SubscriptionsPage() {
  const [editPlan, setEditPlan] = useState<SubscriptionPlan | null>(null)
  const { data: plans = mockPlans } = useQuery({ queryKey: ['subscription-plans'], queryFn: fetchPlans, initialData: mockPlans })

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<EditForm>({
    resolver: zodResolver(editSchema) as any,
  })

  function openEdit(plan: SubscriptionPlan) {
    setEditPlan(plan)
    reset({ monthlyPrice: plan.monthlyPrice, maxProperties: plan.maxProperties, maxRooms: plan.maxRooms, platformCommissionPct: plan.platformCommissionPct })
  }

  async function onSave(data: EditForm) {
    try {
      await apiClient.put(`/admin/subscription-plans/${editPlan!.id}`, data)
    } catch { /* mock */ }
    toast.success(`${editPlan!.name} plan updated`)
    setEditPlan(null)
  }

  const ownerPlanColumns = [
    { key: 'ownerName', label: 'Owner', render: (r: typeof mockOwnerPlans[0]) => <div><p className="font-medium">{r.ownerName}</p><p className="text-xs text-slate-400">{r.email}</p></div> },
    { key: 'plan', label: 'Plan', render: (r: typeof mockOwnerPlans[0]) => <Badge variant={planColors[r.plan] as 'neutral' | 'indigo' | 'success'}>{r.plan}</Badge> },
    { key: 'since', label: 'Subscribed Since' },
  ]

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold text-slate-900">Subscription Plans</h1>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {plans.map((plan) => (
          <Card key={plan.id} className="flex flex-col">
            <CardHeader className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-800">{plan.name}</h2>
              <div className="flex items-center gap-2">
                {plan.isActive ? <CheckCircle className="h-4 w-4 text-emerald-500" /> : <XCircle className="h-4 w-4 text-rose-400" />}
                <Badge variant={plan.isActive ? 'success' : 'danger'}>{plan.isActive ? 'Active' : 'Inactive'}</Badge>
              </div>
            </CardHeader>
            <CardBody className="flex-1 flex flex-col gap-3">
              <p className="text-3xl font-extrabold text-slate-900">
                {plan.monthlyPrice === 0 ? 'Free' : `৳${plan.monthlyPrice.toLocaleString()}`}
                {plan.monthlyPrice > 0 && <span className="text-sm font-normal text-slate-400">/mo</span>}
              </p>
              <ul className="space-y-1.5 text-sm text-slate-600">
                <li>Up to <strong>{plan.maxProperties === 999 ? 'Unlimited' : plan.maxProperties}</strong> properties</li>
                <li>Up to <strong>{plan.maxRooms === 9999 ? 'Unlimited' : plan.maxRooms}</strong> rooms</li>
                <li><strong>{plan.platformCommissionPct}%</strong> platform commission</li>
              </ul>
            </CardBody>
            <CardFooter>
              <Button variant="secondary" size="sm" className="w-full" onClick={() => openEdit(plan)}>
                <Edit2 className="h-3.5 w-3.5" /> Edit Plan
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>

      <div>
        <h2 className="mb-3 text-base font-semibold text-slate-700">Owner Subscriptions</h2>
        <Table<(typeof mockOwnerPlans)[0] & Record<string, unknown>>
          columns={ownerPlanColumns as never}
          data={mockOwnerPlans as never}
          emptyMessage="No owner subscriptions."
        />
      </div>

      {/* Edit Modal */}
      {editPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setEditPlan(null)}>
          <div className="w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <Card>
              <CardHeader className="flex items-center justify-between">
                <h2 className="font-semibold text-slate-800">Edit {editPlan.name} Plan</h2>
                <button onClick={() => setEditPlan(null)} className="rounded-full p-1 hover:bg-slate-100"><X className="h-4 w-4 text-slate-500" /></button>
              </CardHeader>
              <form onSubmit={handleSubmit(onSave)}>
                <CardBody className="flex flex-col gap-3">
                  <Input label="Monthly Price (BDT)" type="number" error={errors.monthlyPrice?.message} {...register('monthlyPrice')} />
                  <Input label="Max Properties" type="number" error={errors.maxProperties?.message} {...register('maxProperties')} />
                  <Input label="Max Rooms" type="number" error={errors.maxRooms?.message} {...register('maxRooms')} />
                  <Input label="Commission %" type="number" step="0.1" error={errors.platformCommissionPct?.message} {...register('platformCommissionPct')} />
                </CardBody>
                <CardFooter className="flex justify-end gap-2">
                  <Button variant="secondary" type="button" onClick={() => setEditPlan(null)}>Cancel</Button>
                  <Button type="submit" isLoading={isSubmitting}>Save Changes</Button>
                </CardFooter>
              </form>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}
