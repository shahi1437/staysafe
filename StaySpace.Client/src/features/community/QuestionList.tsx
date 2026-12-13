import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { MessageCircleQuestion, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { EmptyNote, ErrorNote, Loading } from '../../components/ui/PageParts';
import apiClient from '../../lib/apiClient';
import { errorText, formatDateTime, getData, postData } from '../../lib/apiHelpers';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import type { NeighborhoodQuestion } from '../../types/community.types';

const ROLE_LABELS: Record<string, { bn: string; en: string }> = {
  Owner: { bn: 'মালিক', en: 'Owner' },
  Tenant: { bn: 'ভাড়াটিয়া', en: 'Tenant' },
  Seeker: { bn: 'সন্ধানী', en: 'Seeker' },
  SuperAdmin: { bn: 'অ্যাডমিন', en: 'Admin' },
};

/** Questions and answers about one area, or about every area when none is given. */
export const QuestionList: React.FC<{ area?: string; limit?: number }> = ({ area, limit }) => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { isAuthenticated } = useAuthStore();
  const queryClient = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ['neighborhood', area ?? '', isAuthenticated],
    queryFn: () => getData<NeighborhoodQuestion[]>('/client/neighborhood/questions', area ? { area } : undefined),
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['neighborhood'] });

  const remove = useMutation({
    mutationFn: (path: string) => apiClient.delete(`/client/neighborhood/${path}`),
    onSuccess: refresh,
    onError: (e) => toast.error(errorText(e, isBn)),
  });
  const confirmRemove = (path: string) => {
    if (window.confirm(isBn ? 'মুছে ফেলবেন?' : 'Delete this?')) remove.mutate(path);
  };

  if (isLoading) return <Loading />;
  if (isError) return <ErrorNote error={error} onRetry={() => void refetch()} />;
  if (!data?.length)
    return (
      <EmptyNote>
        {isBn ? 'এই এলাকা নিয়ে এখনো কোনো প্রশ্ন নেই। প্রথম প্রশ্নটি আপনি করুন।' : 'No questions yet. Be the first to ask.'}
      </EmptyNote>
    );

  return (
    <ul className="space-y-4">
      {data.slice(0, limit).map((question) => (
        <li key={question.id} className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex gap-3 min-w-0">
              <MessageCircleQuestion className="h-5 w-5 shrink-0 text-teal-600 mt-0.5" />
              <div className="min-w-0">
                <p className="font-semibold text-slate-800 break-words">{question.body}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {question.area}, {question.city} · {question.authorName} · {formatDateTime(question.createdAt, isBn)}
                </p>
              </div>
            </div>
            {question.canDelete && <DeleteButton isBn={isBn} onClick={() => confirmRemove(`questions/${question.id}`)} />}
          </div>

          {question.answers.length > 0 && (
            <ul className="mt-4 space-y-3 border-t border-slate-100 pt-4 sm:ml-8">
              {question.answers.map((answer) => (
                <li key={answer.id} className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-slate-700 break-words">{answer.body}</p>
                    <p className="mt-1 flex items-center gap-2 text-xs text-slate-500">
                      {answer.authorName}
                      <Badge>{ROLE_LABELS[answer.authorRole]?.[isBn ? 'bn' : 'en'] ?? answer.authorRole}</Badge>
                    </p>
                  </div>
                  {answer.canDelete && <DeleteButton isBn={isBn} onClick={() => confirmRemove(`answers/${answer.id}`)} />}
                </li>
              ))}
            </ul>
          )}

          {isAuthenticated && <AnswerForm isBn={isBn} questionId={question.id} onSent={refresh} />}
        </li>
      ))}
    </ul>
  );
};

const DeleteButton: React.FC<{ isBn: boolean; onClick: () => void }> = ({ isBn, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    aria-label={isBn ? 'মুছুন' : 'Delete'}
    className="shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
  >
    <Trash2 className="h-4 w-4" />
  </button>
);

const AnswerForm: React.FC<{ isBn: boolean; questionId: string; onSent: () => void }> = ({ isBn, questionId, onSent }) => {
  const [body, setBody] = React.useState('');
  const send = useMutation({
    mutationFn: () => postData(`/client/neighborhood/questions/${questionId}/answers`, { body }),
    onSuccess: () => {
      setBody('');
      onSent();
    },
    onError: (e) => toast.error(errorText(e, isBn)),
  });

  return (
    <form
      className="mt-4 flex gap-2 sm:ml-8"
      onSubmit={(e) => {
        e.preventDefault();
        if (body.trim()) send.mutate();
      }}
    >
      <input
        value={body}
        maxLength={500}
        onChange={(e) => setBody(e.target.value)}
        aria-label={isBn ? 'উত্তর' : 'Answer'}
        placeholder={isBn ? 'উত্তর লিখুন...' : 'Write an answer...'}
        className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
      />
      <Button type="submit" size="sm" variant="outline" loading={send.isPending} disabled={!body.trim()}>
        {isBn ? 'উত্তর দিন' : 'Reply'}
      </Button>
    </form>
  );
};
