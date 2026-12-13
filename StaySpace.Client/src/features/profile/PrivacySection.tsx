import React from 'react';
import { useMutation } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Download, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { errorText, getData, postData } from '../../lib/apiHelpers';
import { downloadFile } from '../../lib/calendar';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';

export const PrivacySection: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const navigate = useNavigate();
  const [confirming, setConfirming] = React.useState(false);
  const [password, setPassword] = React.useState('');

  const exportData = useMutation({
    mutationFn: () => getData<Record<string, unknown>>('/client/privacy/export'),
    onSuccess: (data) => downloadFile('stayspace-my-data.json', JSON.stringify(data, null, 2), 'application/json'),
    onError: (e) => toast.error(errorText(e, isBn)),
  });
  const deleteAccount = useMutation({
    mutationFn: () => postData('/client/privacy/delete-account', { password }),
    onSuccess: () => {
      toast.success(isBn ? 'আপনার অ্যাকাউন্ট মুছে গেছে।' : 'Your account has been deleted.');
      clearAuth();
      navigate('/');
    },
    onError: (e) => toast.error(errorText(e, isBn)),
  });

  return (
    <Card>
      <CardHeader>
        <h2 className="text-base font-bold text-slate-800">{isBn ? 'আপনার তথ্য' : 'Your data'}</h2>
      </CardHeader>
      <CardBody className="space-y-6">
        <div className="space-y-3">
          <p className="text-sm text-slate-600">
            {isBn
              ? 'আপনার সম্পর্কে যা যা রাখা আছে, সব একটি ফাইলে নামিয়ে নিন।'
              : 'Download everything kept about you in one file.'}
          </p>
          <Button type="button" variant="outline" size="sm" loading={exportData.isPending} onClick={() => exportData.mutate()}>
            <Download className="h-4 w-4" /> {isBn ? 'আমার তথ্য নামান' : 'Download my data'}
          </Button>
        </div>

        <div className="space-y-3 border-t border-slate-100 pt-5">
          <p className="text-sm text-slate-600">
            {isBn
              ? 'অ্যাকাউন্ট মুছলে নাম, ফোন, ইমেইল ও পছন্দের তালিকা চিরতরে চলে যাবে। NID যাচাইয়ের তথ্য ও পুরোনো ভাড়ার হিসাব রেকর্ড হিসেবে থেকে যাবে। ভাড়া চলমান বা জমা টাকা বাকি থাকলে মোছা যাবে না।'
              : 'Deleting removes your name, phone, email and saved lists for good. Identity-check details and old rent records are kept. It is not possible while a tenancy or deposit is open.'}
          </p>
          {!confirming ? (
            <Button type="button" variant="ghost" size="sm" className="text-rose-600" onClick={() => setConfirming(true)}>
              <Trash2 className="h-4 w-4" /> {isBn ? 'অ্যাকাউন্ট মুছতে চাই' : 'Delete my account'}
            </Button>
          ) : (
            <form
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={(e) => {
                e.preventDefault();
                deleteAccount.mutate();
              }}
            >
              <div className="flex-1">
                <Input
                  id="delete-password"
                  type="password"
                  required
                  autoComplete="current-password"
                  label={isBn ? 'নিশ্চিত করতে পাসওয়ার্ড দিন' : 'Enter your password to confirm'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button type="submit" variant="danger" loading={deleteAccount.isPending}>
                {isBn ? 'চিরতরে মুছুন' : 'Delete forever'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => {
                  setConfirming(false);
                  setPassword('');
                }}
              >
                {isBn ? 'থাক' : 'Keep it'}
              </Button>
            </form>
          )}
        </div>
      </CardBody>
    </Card>
  );
};
