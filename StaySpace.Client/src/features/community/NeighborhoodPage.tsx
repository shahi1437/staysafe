import React from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { Search } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { PageIntro, SignInPrompt } from '../../components/ui/PageParts';
import { errorText, postData } from '../../lib/apiHelpers';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { QuestionList } from './QuestionList';

export const NeighborhoodPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated } = useAuthStore();
  const [params, setParams] = useSearchParams();
  const area = params.get('area') ?? '';
  const [areaInput, setAreaInput] = React.useState(area);
  usePageMeta(
    isBn ? 'এলাকার প্রশ্নোত্তর' : 'Neighbourhood questions',
    isBn ? 'পানি, গ্যাস, নিরাপত্তা, যাতায়াত নিয়ে এলাকার মানুষের কাছে প্রশ্ন করুন।' : 'Ask locals about water, gas, safety and transport.',
  );

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <PageIntro title={isBn ? 'এলাকা সম্পর্কে জেনে নিন' : 'Ask about a neighbourhood'}>
        {isBn
          ? 'বাসা নেওয়ার আগে পানি, গ্যাস, নিরাপত্তা বা যাতায়াত নিয়ে প্রশ্ন করুন। শুধু ইমেইল যাচাই করা সদস্যরা লিখতে পারেন।'
          : 'Ask about water, gas, safety or transport before you move. Only members with a verified email can post.'}
      </PageIntro>

      <div className="grid gap-6 lg:grid-cols-5 items-start">
        <div className="lg:col-span-2">
          {isAuthenticated ? (
            <AskForm key={area} isBn={isBn} area={area} />
          ) : (
            <SignInPrompt>{isBn ? 'প্রশ্ন বা উত্তর দিতে লগইন করুন।' : 'Sign in to ask or answer.'}</SignInPrompt>
          )}
        </div>

        <div className="lg:col-span-3 space-y-4">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              setParams(areaInput.trim() ? { area: areaInput.trim() } : {});
            }}
          >
            <div className="flex-1">
              <Input
                id="nb-area"
                aria-label={isBn ? 'এলাকা' : 'Area'}
                placeholder={isBn ? 'এলাকার নাম (যেমন Mirpur)' : 'Area name (e.g. Mirpur)'}
                value={areaInput}
                onChange={(e) => setAreaInput(e.target.value)}
              />
            </div>
            <Button type="submit" variant="outline">
              <Search className="h-4 w-4" /> {isBn ? 'খুঁজুন' : 'Find'}
            </Button>
          </form>
          <QuestionList area={area || undefined} />
        </div>
      </div>
    </div>
  );
};

const AskForm: React.FC<{ isBn: boolean; area: string }> = ({ isBn, area }) => {
  const queryClient = useQueryClient();
  const [form, setForm] = React.useState({ area, city: 'Dhaka', body: '' });
  const ask = useMutation({
    mutationFn: () => postData('/client/neighborhood/questions', form),
    onSuccess: () => {
      toast.success(isBn ? 'প্রশ্নটি প্রকাশ হয়েছে।' : 'Your question is live.');
      setForm((current) => ({ ...current, body: '' }));
      void queryClient.invalidateQueries({ queryKey: ['neighborhood'] });
    },
    onError: (e) => toast.error(errorText(e, isBn)),
  });

  return (
    <Card>
      <CardHeader>
        <h2 className="font-bold text-slate-800">{isBn ? 'প্রশ্ন করুন' : 'Ask a question'}</h2>
      </CardHeader>
      <CardBody>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            ask.mutate();
          }}
        >
          <Input id="ask-area" required maxLength={100} label={isBn ? 'এলাকা' : 'Area'} value={form.area} onChange={(e) => setForm({ ...form, area: e.target.value })} />
          <Input id="ask-city" required maxLength={100} label={isBn ? 'শহর' : 'City'} value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
          <div className="flex flex-col gap-1.5">
            <label htmlFor="ask-body" className="text-sm font-medium text-slate-700">
              {isBn ? 'আপনার প্রশ্ন' : 'Your question'}
            </label>
            <textarea
              id="ask-body"
              required
              rows={4}
              minLength={10}
              maxLength={500}
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              placeholder={isBn ? 'যেমন: রাতে রাস্তায় আলো থাকে? গ্যাসের চাপ কেমন?' : 'e.g. Are the streets lit at night?'}
              className="w-full rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <Button type="submit" className="w-full" loading={ask.isPending}>
            {isBn ? 'প্রশ্ন প্রকাশ করুন' : 'Post question'}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
};
