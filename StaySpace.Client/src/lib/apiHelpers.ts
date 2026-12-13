import { isAxiosError } from 'axios';
import apiClient from './apiClient';

export async function getData<T>(url: string, params?: Record<string, unknown>): Promise<T> {
  const res = await apiClient.get(url, { params });
  return res.data?.data as T;
}

export async function postData<T>(url: string, body?: unknown): Promise<T> {
  const res = await apiClient.post(url, body);
  return res.data?.data as T;
}

/** True when the request never reached the server, as opposed to the server refusing it. */
export const isOfflineError = (error: unknown) => isAxiosError(error) && !error.response;

export function errorText(error: unknown, isBn: boolean): string {
  if (isAxiosError(error)) {
    if (!error.response) return isBn ? 'ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না।' : 'No internet connection.';
    if (error.response.status === 429)
      return isBn ? 'একটু পরে আবার চেষ্টা করুন।' : 'Too many requests. Please try again in a minute.';
    const body = error.response.data as { message?: string; errors?: string[] } | undefined;
    const message = body?.errors?.[0] || body?.message;
    if (message) return message;
  }
  return isBn ? 'এখন কাজটি করা যাচ্ছে না। একটু পরে আবার চেষ্টা করুন।' : 'This is not available right now. Please try again later.';
}

export const taka = (amount: number) => `৳${Math.round(amount).toLocaleString('en-US')}`;

export const formatDateTime = (iso: string, isBn: boolean) =>
  new Date(iso).toLocaleString(isBn ? 'bn-BD' : 'en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });

export const RENTAL_TARGET_LABELS: Record<string, { bn: string; en: string }> = {
  WholeFlat: { bn: 'সম্পূর্ণ ফ্ল্যাট', en: 'Whole flat' },
  SingleRoom: { bn: 'সিঙ্গেল রুম', en: 'Single room' },
  PerSeat: { bn: 'প্রতি সিট', en: 'Per seat' },
};
