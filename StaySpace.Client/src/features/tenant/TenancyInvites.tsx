import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Home } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { errorText, getData, postData, taka } from '../../lib/apiHelpers';
import { useI18nStore } from '../../store/i18nStore';

interface TenancyInvite {
  id: string;
  ownerName: string;
  propertyTitle: string;
  propertyAddress: string;
  monthlyRent: number;
}

/** An owner says "this person lives in my home". Bills start only if the person agrees. */
export const TenancyInvites: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ['tenancy-invites'],
    queryFn: () => getData<TenancyInvite[]>('/client/listing-trust/tenancy-invites'),
    retry: false,
  });
  const answer = useMutation({
    mutationFn: ({ id, accept }: { id: string; accept: boolean }) =>
      postData(`/client/listing-trust/tenancy-invites/${id}/${accept ? 'accept' : 'decline'}`),
    onSuccess: (_, v) => {
      toast.success(v.accept ? (isBn ? 'বাসাটি আপনার অ্যাকাউন্টে যুক্ত হয়েছে।' : 'The home is now in your account.') : isBn ? 'অনুরোধ ফিরিয়ে দেওয়া হয়েছে।' : 'Declined.');
      // The layout reads the new role and menu on the next load.
      if (v.accept) window.location.assign('/portal/tenant/invoices');
    },
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['tenancy-invites'] }),
  });
  if (!Array.isArray(data) || data.length === 0) return null;

  return (
    <div className="space-y-3">
      {data.map((invite) => (
        <section key={invite.id} className="rounded-2xl border border-teal-200 bg-teal-50 p-5">
          <h2 className="flex items-center gap-2 font-bold text-slate-900">
            <Home className="h-5 w-5 text-teal-600" /> {isBn ? 'আপনি কি এই বাসায় থাকেন?' : 'Do you live here?'}
          </h2>
          <p className="mt-1 text-sm text-slate-700">
            {invite.ownerName}: <strong>{invite.propertyTitle}</strong>, {invite.propertyAddress}. {isBn ? 'মাসিক ভাড়া' : 'Monthly rent'} {taka(invite.monthlyRent)}.
          </p>
          <p className="mt-1 text-xs text-slate-600">
            {isBn ? 'হ্যাঁ বললে এই বাসার বিল এখানে আসবে। না চিনলে "না" বলুন।' : 'If you accept, bills for this home appear here. If you do not know it, choose No.'}
          </p>
          <div className="mt-4 flex gap-2">
            <Button size="sm" variant="primary" disabled={answer.isPending} onClick={() => answer.mutate({ id: invite.id, accept: true })}>
              {isBn ? 'হ্যাঁ, থাকি' : 'Yes, I do'}
            </Button>
            <Button size="sm" variant="outline" disabled={answer.isPending} onClick={() => answer.mutate({ id: invite.id, accept: false })}>
              {isBn ? 'না' : 'No'}
            </Button>
          </div>
        </section>
      ))}
    </div>
  );
};
