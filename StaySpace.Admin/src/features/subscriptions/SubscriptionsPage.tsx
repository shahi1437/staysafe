import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Edit2, X, CheckCircle, Loader2 } from 'lucide-react'
import { Card, CardHeader, CardBody } from '../../components/ui/Card'
import { Button } from '../../components/ui/Button'
import { Input } from '../../components/ui/Input'
import { Badge } from '../../components/ui/Badge'
import apiClient from '../../lib/apiClient'
import type { SubscriptionPlan } from '../../types/admin.types'

const planColors: Record<string, 'neutral' | 'indigo' | 'success'> = {
  'Free Tier': 'neutral',
  'Basic Listing': 'neutral',
  'Personal Homeowner (Free Forever)': 'neutral',
  'Pro Landlord': 'indigo',
  'Growth Landlord': 'indigo',
  'Vacancy Boost + Trust Kit (Pay-Per-Vacancy)': 'indigo',
  'Enterprise SaaS': 'success',
  'Portfolio & Complex': 'success',
  'Shared Hostel Auto-Desk (20+ Beds Optional)': 'success',
}

const editSchema = z.object({
  monthlyPrice: z.number().min(0),
  maxProperties: z.number().min(1),
  maxRooms: z.number().min(1),
  platformCommissionPct: z.number().min(0).max(100),
})

type EditForm = z.infer<typeof editSchema>

async function fetchPlans(): Promise<SubscriptionPlan[]> {
  try {
    const res = await apiClient.get('/admin/subscription-plans')
    const list = res.data?.data ?? res.data ?? []
    return list.map((p: any) => ({
      id: p.id,
      name: p.name,
      maxProperties: p.maxProperties,
      maxRooms: p.maxRooms,
      monthlyPrice: p.monthlyPrice,
      platformCommissionPct: p.platformCommissionPct,
      isActive: p.isActive,
    }))
  } catch (err) {
    console.error('Failed to load subscription plans from Supabase', err)
    return []
  }
}

export default function SubscriptionsPage() {
  const [editPlan, setEditPlan] = useState<SubscriptionPlan | null>(null)
  const qc = useQueryClient()
  const { data: plans = [], isLoading } = useQuery({
    queryKey: ['subscription-plans'],
    queryFn: fetchPlans,
  })

  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<EditForm>({
    resolver: zodResolver(editSchema),
  })

  function openEdit(plan: SubscriptionPlan) {
    setEditPlan(plan)
    reset({
      monthlyPrice: plan.monthlyPrice,
      maxProperties: plan.maxProperties,
      maxRooms: plan.maxRooms,
      platformCommissionPct: plan.platformCommissionPct,
    })
  }

  const updateMutation = useMutation({
    mutationFn: async (data: EditForm) => {
      if (!editPlan) return
      await apiClient.put(`/admin/subscription-plans/${editPlan.id}`, {
        ...editPlan,
        ...data,
      })
    },
    onSuccess: () => {
      toast.success('Subscription plan updated and saved to Supabase!')
      setEditPlan(null)
      qc.invalidateQueries({ queryKey: ['subscription-plans'] })
    },
    onError: () => toast.error('Failed to update subscription plan'),
  })

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-bold text-slate-900">Service Packs &amp; Platform Tiers</h1>
        <p className="text-xs text-slate-500 mt-1">Manage zero-subscription core tiers, pay-per-vacancy packs, and optional hostel automation settings.</p>
      </div>

      {isLoading ? (
        <div className="flex items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
          <Loader2 className="h-6 w-6 text-indigo-600 animate-spin mr-2" />
          <span className="text-sm text-slate-500">Loading subscription tiers from Supabase...</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {plans.map((p) => {
            const variant = planColors[p.name] || 'indigo'
            return (
              <Card key={p.id} className="relative flex flex-col justify-between">
                <CardHeader className="flex items-center justify-between">
                  <Badge variant={variant}>{p.name}</Badge>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(p)}>
                    <Edit2 className="h-3.5 w-3.5 text-slate-500" />
                  </Button>
                </CardHeader>
                <CardBody className="flex flex-col gap-3">
                  <div>
                    <span className="text-3xl font-extrabold text-slate-900">৳{p.monthlyPrice.toLocaleString()}</span>
                    <span className="text-xs text-slate-500"> / month</span>
                  </div>
                  <ul className="flex flex-col gap-2 text-xs text-slate-600">
                    <li className="flex items-center gap-1.5"><CheckCircle className="h-3.5 w-3.5 text-emerald-500" /> Up to {p.maxProperties} properties</li>
                    <li className="flex items-center gap-1.5"><CheckCircle className="h-3.5 w-3.5 text-emerald-500" /> Up to {p.maxRooms} total rooms/units</li>
                    <li className="flex items-center gap-1.5"><CheckCircle className="h-3.5 w-3.5 text-emerald-500" /> {p.platformCommissionPct}% online service fee (0% cash)</li>
                  </ul>
                </CardBody>
              </Card>
            )
          })}
        </div>
      )}

      {/* Edit Modal */}
      {editPlan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-md shadow-xl">
            <CardHeader className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900">Edit {editPlan.name} Tier</h2>
              <button onClick={() => setEditPlan(null)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100">
                <X className="h-5 w-5" />
              </button>
            </CardHeader>
            <form onSubmit={handleSubmit((d) => updateMutation.mutate(d))}>
              <CardBody className="flex flex-col gap-4">
                <Input label="Monthly Price (BDT)" type="number" {...register('monthlyPrice', { valueAsNumber: true })} error={errors.monthlyPrice?.message} />
                <Input label="Max Properties" type="number" {...register('maxProperties', { valueAsNumber: true })} error={errors.maxProperties?.message} />
                <Input label="Max Rooms" type="number" {...register('maxRooms', { valueAsNumber: true })} error={errors.maxRooms?.message} />
                <Input label="Commission (%)" type="number" step="0.1" {...register('platformCommissionPct', { valueAsNumber: true })} error={errors.platformCommissionPct?.message} />
                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <Button variant="secondary" type="button" onClick={() => setEditPlan(null)}>Cancel</Button>
                  <Button variant="primary" type="submit" disabled={isSubmitting || updateMutation.isPending}>Save to Supabase</Button>
                </div>
              </CardBody>
            </form>
          </Card>
        </div>
      )}
    </div>
  )
}
