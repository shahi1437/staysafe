/** Percentage of monthly income that rent should stay within (a common guideline). */
export const RENT_LIMIT_PERCENT = 30;

export const COST_FIELDS = [
  'rent',
  'electricity',
  'gas',
  'water',
  'internet',
  'serviceCharge',
  'commute',
  'food',
  'other',
] as const;

export type CostField = (typeof COST_FIELDS)[number];
export type CostInputs = Record<CostField, string>;

export interface CostSummary {
  rent: number;
  bills: number;
  commute: number;
  food: number;
  other: number;
  total: number;
}

export const EMPTY_COSTS: CostInputs = {
  rent: '',
  electricity: '',
  gas: '',
  water: '',
  internet: '',
  serviceCharge: '',
  commute: '',
  food: '',
  other: '',
};

const BENGALI_ZERO = '০'.charCodeAt(0);

/** Keeps whole-taka digits only, accepting Bengali numerals, and caps the length at 7 digits. */
export function sanitizeTaka(raw: string): string {
  return raw
    .replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - BENGALI_ZERO))
    .replace(/[.].*$/, '')
    .replace(/\D/g, '')
    .replace(/^0+(?=\d)/, '')
    .slice(0, 7);
}

export function toTaka(value: string): number {
  return Number(sanitizeTaka(value)) || 0;
}

export function summarizeCosts(inputs: CostInputs): CostSummary {
  const rent = toTaka(inputs.rent);
  const bills =
    toTaka(inputs.electricity) +
    toTaka(inputs.gas) +
    toTaka(inputs.water) +
    toTaka(inputs.internet) +
    toTaka(inputs.serviceCharge);
  const commute = toTaka(inputs.commute);
  const food = toTaka(inputs.food);
  const other = toTaka(inputs.other);
  return { rent, bills, commute, food, other, total: rent + bills + commute + food + other };
}

/** Highest whole-taka rent that stays within RENT_LIMIT_PERCENT. */
export function maxAffordableRent(income: number): number {
  return Math.floor((income * RENT_LIMIT_PERCENT) / 100);
}

/** Percentage with one decimal, or null when there is nothing to compare against. */
export function percentOf(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 1000) / 10 : null;
}
