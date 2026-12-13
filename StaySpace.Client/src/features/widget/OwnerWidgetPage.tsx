import React from 'react';
import toast from 'react-hot-toast';
import { Copy } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';

export const OwnerWidgetPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const ownerId = useAuthStore((s) => s.user?.id);
  const address = `${window.location.origin}/embed/owner/${ownerId}`;
  const code = `<iframe src="${address}" title="StaySpace" width="100%" height="520" style="border:0" loading="lazy"></iframe>`;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{isBn ? 'নিজের ওয়েবসাইটে বাসা দেখান' : 'Show listings on your website'}</h1>
        <p className="mt-1 text-sm text-slate-600">
          {isBn
            ? 'নিচের কোডটি কপি করে আপনার ওয়েবসাইটে বসান। নতুন বাসা দিলে সেখানেও দেখাবে।'
            : 'Copy this code into your website. New listings appear there by themselves.'}
        </p>
      </div>
      <Card>
        <CardHeader className="flex items-center justify-between gap-3">
          <h2 className="font-bold text-slate-800">{isBn ? 'কোড' : 'Code'}</h2>
          <Button
            size="sm"
            variant="outline"
            onClick={() =>
              void navigator.clipboard.writeText(code).then(
                () => toast.success(isBn ? 'কপি হয়েছে।' : 'Copied.'),
                () => toast.error(isBn ? 'কপি করা যায়নি।' : 'Could not copy.'),
              )
            }
          >
            <Copy className="h-4 w-4" /> {isBn ? 'কপি করুন' : 'Copy'}
          </Button>
        </CardHeader>
        <CardBody>
          <pre className="whitespace-pre-wrap break-all rounded-xl bg-slate-50 p-4 text-xs text-slate-700">{code}</pre>
        </CardBody>
      </Card>
      <Card>
        <CardHeader>
          <h2 className="font-bold text-slate-800">{isBn ? 'দেখতে যেমন হবে' : 'Preview'}</h2>
        </CardHeader>
        <CardBody>
          <iframe src={`/embed/owner/${ownerId}`} title="StaySpace" className="h-[520px] w-full rounded-xl border border-slate-200" />
        </CardBody>
      </Card>
    </div>
  );
};
