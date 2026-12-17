import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { CalendarPlus, Plus } from 'lucide-react';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { EmptyNote, ErrorNote, Loading } from '../../components/ui/PageParts';
import { errorText, formatDateTime, getData, postData } from '../../lib/apiHelpers';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import type { VisitSlot } from '../../types/community.types';
import { addToCalendar } from './VisitsPage';

export const OwnerVisitsPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const userId = useAuthStore((s) => s.user?.id);
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState({ propertyId: '', startsAt: '', durationMinutes: '30' });

  const properties = useQuery({
    queryKey: ['owner-properties', userId],
    queryFn: () => getData<{ id: string; title: string }[]>(`/client/properties/owner/${userId}`),
    enabled: Boolean(userId),
  });
  const slots = useQuery({
    queryKey: ['visits', 'owner'],
    queryFn: () => getData<VisitSlot[]>('/client/visits/owner'),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['visits'] });

  const create = useMutation({
    mutationFn: () =>
      postData('/client/visits', {
        propertyId: form.propertyId,
        startsAt: new Date(form.startsAt).toISOString(),
        durationMinutes: Number(form.durationMinutes),
      }),
    onSuccess: () => {
      toast.success(isBn ? 'সময় যোগ হয়েছে।' : 'Time added.');
      setForm((current) => ({ ...current, startsAt: '' }));
      void refresh();
    },
    onError: (e) => toast.error(errorText(e, isBn)),
  });
  const cancel = useMutation({
    mutationFn: (id: string) => postData(`/client/visits/${id}/cancel`),
    onSuccess: refresh,
    onError: (e) => toast.error(errorText(e, isBn)),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{isBn ? 'বাসা দেখানোর সময়' : 'Visit times'}</h1>
        <p className="mt-1 text-sm text-slate-600">
          {isBn
            ? 'কখন বাসা দেখাতে পারবেন তা দিন। আগ্রহীরা নিজেরাই সময় বেছে নেবেন।'
            : 'Add the times you can show a home. Visitors pick one themselves.'}
        </p>
      </div>

      <Card>
        <CardHeader>
          <h2 className="font-bold text-slate-800">{isBn ? 'নতুন সময় দিন' : 'Add a time'}</h2>
        </CardHeader>
        <CardBody>
          <form
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 items-end"
            onSubmit={(e) => {
              e.preventDefault();
              create.mutate();
            }}
          >
            <Select
              id="slot-property"
              required
              label={isBn ? 'বাসা' : 'Listing'}
              placeholder={isBn ? 'বেছে নিন' : 'Choose'}
              value={form.propertyId}
              onChange={(e) => setForm({ ...form, propertyId: e.target.value })}
              options={(properties.data ?? []).map((p) => ({ value: p.id, label: p.title }))}
            />
            <Input
              id="slot-start"
              required
              type="datetime-local"
              label={isBn ? 'তারিখ ও সময়' : 'Date and time'}
              value={form.startsAt}
              onChange={(e) => setForm({ ...form, startsAt: e.target.value })}
            />
            <Select
              id="slot-duration"
              label={isBn ? 'কতক্ষণ' : 'Length'}
              value={form.durationMinutes}
              onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
              options={[15, 30, 45, 60].map((m) => ({ value: String(m), label: isBn ? `${m} মিনিট` : `${m} minutes` }))}
            />
            <Button type="submit" loading={create.isPending}>
              <Plus className="h-4 w-4" /> {isBn ? 'যোগ করুন' : 'Add'}
            </Button>
          </form>
        </CardBody>
      </Card>

      {slots.isLoading ? (
        <Loading />
      ) : slots.isError ? (
        <ErrorNote error={slots.error} onRetry={() => void slots.refetch()} />
      ) : !slots.data?.length ? (
        <EmptyNote>{isBn ? 'এখনো কোনো সময় দেননি।' : 'No times added yet.'}</EmptyNote>
      ) : (
        <ul className="space-y-3">
          {slots.data.map((slot) => (
            <li key={slot.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div>
                <p className="font-bold text-slate-800">{formatDateTime(slot.startsAt, isBn)}</p>
                <p className="text-sm text-slate-600">{slot.propertyTitle}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {slot.visitorName ? (
                  <>
                    <Badge variant="success">
                      {isBn ? 'আসবেন' : 'Visitor'}: {slot.visitorName}
                    </Badge>
                    {slot.meetCode && (
                      <span className="text-sm text-slate-700" title={isBn ? 'ভিজিটরকে শেষ দুই সংখ্যা বলতে বলুন' : 'Ask the visitor for the last two digits'}>
                        {isBn ? 'দরজার কোড' : 'Door code'} <strong className="font-mono tracking-widest">{slot.meetCode}</strong>
                      </span>
                    )}
                    <Button size="sm" variant="outline" onClick={() => addToCalendar(slot, isBn)}>
                      <CalendarPlus className="h-4 w-4" /> {isBn ? 'ক্যালেন্ডার' : 'Calendar'}
                    </Button>
                  </>
                ) : (
                  <Badge>{isBn ? 'খালি আছে' : 'Open'}</Badge>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={cancel.isPending}
                  onClick={() => {
                    if (!slot.visitorName || window.confirm(isBn ? 'একজন এই সময়টি বুক করেছেন। তবু বাতিল করবেন?' : 'Someone booked this time. Cancel anyway?'))
                      cancel.mutate(slot.id);
                  }}
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
