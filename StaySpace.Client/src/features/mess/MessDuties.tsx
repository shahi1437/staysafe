import React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { FileDown, ShoppingBasket } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import apiClient from '../../lib/apiClient';
import { errorText } from '../../lib/apiHelpers';
import { printHtml } from '../../lib/receipt';
import { dhakaToday, shiftDay, type MessMonth } from './messApi';

const field = 'rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500';

/** Whose turn it is to shop, and until when meals can be changed. */
export const MessDuties: React.FC<{ data: MessMonth; isBn: boolean }> = ({ data, isBn }) => {
  const queryClient = useQueryClient();
  const today = dhakaToday();
  const first = today.startsWith(data.month) ? today : `${data.month}-01`;
  const days = Array.from({ length: 7 }, (_, i) => shiftDay(first, i)).filter((d) => d.startsWith(data.month));
  const save = useMutation({
    mutationFn: ({ path, body }: { path: string; body: unknown }) => apiClient.put(`/client/messes/${data.id}/${path}`, body),
    onError: (e) => toast.error(errorText(e, isBn)),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['mess', data.id] }),
  });
  const active = data.members.filter((m) => m.isActive);
  const turnOf = (day: string) => data.duties?.find((d) => d.day === day)?.memberId ?? '';
  const clock = (hour: number) => new Date(2000, 0, 1, hour).toLocaleTimeString(isBn ? 'bn-BD' : 'en-US', { hour: 'numeric' });
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5">
      <h2 className="flex items-center gap-2 font-bold text-slate-800"><ShoppingBasket className="h-5 w-5 text-teal-600" /> {isBn ? 'বাজারের পালা' : 'Shopping turns'}</h2>
      <ul className="mt-3 divide-y divide-slate-100">
        {days.map((day) => (
          <li key={day} className="flex items-center justify-between gap-3 py-2.5 text-sm">
            <span className={day === today ? 'font-bold text-teal-700' : 'text-slate-700'}>
              {day === today ? (isBn ? 'আজ' : 'Today') : new Date(`${day}T00:00:00Z`).toLocaleDateString(isBn ? 'bn-BD' : 'en-GB', { weekday: 'long', day: 'numeric', timeZone: 'UTC' })}
            </span>
            {data.isManager ? (
              <select className={field} aria-label={`${day}: ${isBn ? 'কার পালা' : 'whose turn'}`} value={turnOf(day)} onChange={(e) => save.mutate({ path: 'duty', body: { day, memberId: e.target.value || null } })}>
                <option value="">{isBn ? 'ঠিক হয়নি' : 'Not set'}</option>
                {active.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
              </select>
            ) : (
              <strong className="text-slate-800">{active.find((m) => m.id === turnOf(day))?.name ?? (isBn ? 'ঠিক হয়নি' : 'Not set')}</strong>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-4 border-t border-slate-100 pt-4 text-sm text-slate-700">
        {data.isManager ? (
          <label className="flex flex-wrap items-center justify-between gap-3">
            {isBn ? 'আজকের মিল বদলানোর শেষ সময়' : "Last hour to change today's meals"}
            <select className={field} value={data.mealCutoffHour ?? ''} onChange={(e) => save.mutate({ path: 'cutoff', body: { hour: e.target.value === '' ? null : Number(e.target.value) } })}>
              <option value="">{isBn ? 'সীমা নেই' : 'No limit'}</option>
              {Array.from({ length: 18 }, (_, i) => i + 6).map((h) => <option key={h} value={h}>{clock(h)}</option>)}
            </select>
          </label>
        ) : (
          data.mealCutoffHour != null && <p>{isBn ? `আজকের মিল ${clock(data.mealCutoffHour)} পর্যন্ত বদলানো যায়।` : `Today's meals can be changed until ${clock(data.mealCutoffHour)}.`}</p>
        )}
      </div>
    </section>
  );
};

const escape = (value: string) => value.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

/** Opens the print window, where every phone and computer can also save a PDF. */
export const MessPdfButton: React.FC<{ data: MessMonth; monthName: string; isBn: boolean }> = ({ data, monthName, isBn }) => {
  const tk = (v: number) => `৳${Math.round(v).toLocaleString(isBn ? 'bn-BD' : 'en-US')}`;
  const n = (v: number) => v.toLocaleString(isBn ? 'bn-BD' : 'en-US');
  const print = () => {
    const head = isBn ? ['নাম', 'মিল', 'মিলের খরচ', 'অন্য খরচ', 'দিয়েছেন', 'হিসাব'] : ['Name', 'Meals', 'Meal cost', 'Other', 'Paid', 'Balance'];
    const rows = data.members.map((m) => `<tr><td>${escape(m.name)}</td><td>${n(m.meals)}</td><td>${tk(m.mealCost)}</td><td>${tk(m.sharedCost)}</td><td>${tk(m.paid)}</td><td><b>${m.balance < 0 ? (isBn ? 'দেবে' : 'owes') : isBn ? 'পাবে' : 'gets'} ${tk(Math.abs(m.balance))}</b></td></tr>`).join('');
    const costs = data.entries.map((e) => `<tr><td>${e.day}</td><td>${escape(data.members.find((m) => m.id === e.memberId)?.name ?? '')}</td><td>${escape(e.note || e.kind)}</td><td>${tk(e.amount)}</td></tr>`).join('');
    printHtml(
      `<!doctype html><html><head><meta charset="utf-8"/><title>${escape(data.name)} ${monthName}</title><style>body{font-family:system-ui,"Noto Sans Bengali",sans-serif;padding:24px;color:#0f172a}table{border-collapse:collapse;width:100%;margin:12px 0 28px}td,th{border:1px solid #cbd5e1;padding:8px;text-align:left;font-size:14px}h1{margin:0}</style></head><body><h1>${escape(data.name)}</h1><p>${monthName}. ${isBn ? 'মিল রেট' : 'Meal rate'} ${tk(data.mealRate)}, ${isBn ? 'মোট মিল' : 'meals'} ${n(data.totalMeals)}, ${isBn ? 'বাজার' : 'shopping'} ${tk(data.bazarTotal)}</p><table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows}</table><table>${costs}</table></body></html>`,
      `mess-${data.month}.html`,
    );
  };
  return <Button size="sm" variant="outline" onClick={print}><FileDown className="h-4 w-4" /> PDF</Button>;
};
