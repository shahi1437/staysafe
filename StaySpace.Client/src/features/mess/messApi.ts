import apiClient from '../../lib/apiClient';

export interface MessListItem {
  id: string;
  name: string;
  isManager: boolean;
  memberCount: number;
}

export interface MessMemberMonth {
  id: string;
  name: string;
  isActive: boolean;
  hasAccount: boolean;
  meals: number;
  mealCost: number;
  sharedCost: number;
  paid: number;
  balance: number;
}

export type EntryKind = 'Bazar' | 'Shared' | 'Deposit';

export interface MessEntry {
  id: string;
  memberId?: string;
  day: string;
  kind: EntryKind;
  amount: number;
  note: string;
  canDelete: boolean;
}

export interface MessMonth {
  id: string;
  name: string;
  month: string;
  isManager: boolean;
  joinCode?: string;
  myMemberId?: string;
  totalMeals: number;
  bazarTotal: number;
  sharedTotal: number;
  depositTotal: number;
  mealRate: number;
  cashInHand: number;
  members: MessMemberMonth[];
  meals: { memberId: string; day: string; meals: number }[];
  entries: MessEntry[];
  duties?: { day: string; memberId: string }[];
  mealCutoffHour?: number;
}

const base = '/client/messes';
export const setMeal = (id: string, body: { memberId: string; day: string; meals: number }) => apiClient.put(`${base}/${id}/meals`, body);
export const removeMember = (id: string, memberId: string) => apiClient.delete(`${base}/${id}/members/${memberId}`);
export const removeEntry = (id: string, entryId: string) => apiClient.delete(`${base}/${id}/entries/${entryId}`);
export const removeMess = (id: string) => apiClient.delete(`${base}/${id}`);

/** Today in Bangladesh, whatever the clock of the device says. */
export const dhakaToday = () => new Date(Date.now() + 6 * 3_600_000).toISOString().slice(0, 10);

export function shiftMonth(month: string, by: number): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
}

export function shiftDay(day: string, by: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + by * 86_400_000).toISOString().slice(0, 10);
}
