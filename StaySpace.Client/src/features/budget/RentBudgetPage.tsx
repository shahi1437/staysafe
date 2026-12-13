import React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Calculator, CheckCircle2, Info, Loader2, MapPin, RotateCcw, Search, Wallet } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { useI18nStore } from '../../store/i18nStore';
import { useSearchStore } from '../../store/searchStore';
import { searchProperties } from '../search/services/searchApi';
import {
  EMPTY_COSTS,
  RENT_LIMIT_PERCENT,
  maxAffordableRent,
  percentOf,
  sanitizeTaka,
  summarizeCosts,
  toTaka,
  type CostField,
  type CostInputs,
} from '../../lib/rentBudget';

const taka = (amount: number) => `৳${amount.toLocaleString('en-US')}`;

const FIELD_LABELS: Record<CostField, { bn: string; en: string }> = {
  rent: { bn: 'বাসা ভাড়া', en: 'Rent' },
  electricity: { bn: 'বিদ্যুৎ বিল', en: 'Electricity' },
  gas: { bn: 'গ্যাস বিল', en: 'Gas' },
  water: { bn: 'পানির বিল', en: 'Water' },
  internet: { bn: 'ইন্টারনেট', en: 'Internet' },
  serviceCharge: { bn: 'সার্ভিস চার্জ', en: 'Service charge' },
  commute: { bn: 'যাতায়াত', en: 'Commute' },
  food: { bn: 'খাবার', en: 'Food' },
  other: { bn: 'অন্যান্য', en: 'Other' },
};

const FIELD_ORDER = Object.keys(FIELD_LABELS) as CostField[];

export const RentBudgetPage: React.FC = () => {
  const { lang } = useI18nStore();
  const isBn = lang === 'bn';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setFilter = useSearchStore((s) => s.setFilter);
  const resetFilter = useSearchStore((s) => s.resetFilter);

  // Listing pages link here with that listing's own rent, gas and water charges.
  const [costs, setCosts] = React.useState<CostInputs>(() => ({
    ...EMPTY_COSTS,
    rent: sanitizeTaka(searchParams.get('rent') ?? ''),
    gas: sanitizeTaka(searchParams.get('gas') ?? ''),
    water: sanitizeTaka(searchParams.get('water') ?? ''),
  }));
  const [income, setIncome] = React.useState('');
  // Listings load only on request, so no figure leaves the browser while the visitor is typing.
  const [searchedRent, setSearchedRent] = React.useState<number | null>(null);

  const summary = summarizeCosts(costs);
  const incomeAmount = toTaka(income);
  const affordableRent = maxAffordableRent(incomeAmount);
  const rentShare = percentOf(summary.rent, incomeAmount);
  const withinLimit = summary.rent <= affordableRent;
  const remaining = incomeAmount - summary.total;
  const showMatches = searchedRent !== null && searchedRent === affordableRent && affordableRent > 0;

  const { data: matches, isFetching } = useQuery({
    queryKey: ['properties', 'affordable', searchedRent],
    queryFn: () =>
      searchProperties({ maxRent: searchedRent!, sortBy: 'HighestRent', pageNumber: 1, pageSize: 6 }),
    enabled: showMatches,
  });

  const breakdown = [
    { key: 'rent', label: isBn ? 'ভাড়া' : 'Rent', amount: summary.rent },
    { key: 'bills', label: isBn ? 'সব বিল' : 'Bills', amount: summary.bills },
    { key: 'commute', label: isBn ? 'যাতায়াত' : 'Commute', amount: summary.commute },
    { key: 'food', label: isBn ? 'খাবার' : 'Food', amount: summary.food },
    { key: 'other', label: isBn ? 'অন্যান্য' : 'Other', amount: summary.other },
  ];

  const handleReset = () => {
    setCosts(EMPTY_COSTS);
    setIncome('');
    setSearchedRent(null);
  };

  const handleViewAll = () => {
    resetFilter();
    setFilter({ maxRent: affordableRent, sortBy: 'HighestRent' });
    navigate('/search');
  };

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14">
      <div className="max-w-2xl mb-8">
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          {isBn ? 'মাসে মোট কত খরচ হবে?' : 'What will living there really cost?'}
        </h1>
        <p className="mt-2 text-sm sm:text-base text-slate-600">
          {isBn
            ? 'ভাড়ার সাথে বিল, যাতায়াত ও খাবার যোগ করে আসল মাসিক খরচ দেখুন। আয় দিলে কত ভাড়ার বাসা আপনার সাধ্যের মধ্যে, তা-ও জানতে পারবেন।'
            : 'Add bills, commute and food to the rent to see the real monthly cost. Enter your income to see how much rent you can afford.'}
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-5 items-start">
        <Card className="lg:col-span-3">
          <CardHeader className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 font-bold text-slate-800">
              <Calculator className="h-5 w-5 text-teal-600" />
              {isBn ? 'মাসিক খরচ (টাকা)' : 'Monthly costs (BDT)'}
            </h2>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" /> {isBn ? 'মুছে ফেলুন' : 'Clear'}
            </button>
          </CardHeader>
          <CardBody className="grid gap-4 sm:grid-cols-2">
            {FIELD_ORDER.map((field) => (
              <Input
                key={field}
                id={`budget-${field}`}
                label={FIELD_LABELS[field][lang]}
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                leftElement="৳"
                value={costs[field]}
                onChange={(e) => {
                  const value = sanitizeTaka(e.target.value);
                  setCosts((prev) => ({ ...prev, [field]: value }));
                }}
              />
            ))}
          </CardBody>
        </Card>

        <div className="lg:col-span-2 space-y-6">
          <Card>
            <CardBody>
              <p className="text-sm text-slate-500">{isBn ? 'মোট মাসিক খরচ' : 'Total monthly cost'}</p>
              <p className="text-3xl font-extrabold text-teal-700" data-testid="budget-total" aria-live="polite">
                {taka(summary.total)}
              </p>
              <ul className="mt-5 space-y-3">
                {breakdown.map(({ key, label, amount }) => (
                  <li key={key}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">{label}</span>
                      <span className="font-semibold text-slate-800">{taka(amount)}</span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-teal-600"
                        style={{ width: `${percentOf(amount, summary.total) ?? 0}%` }}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="flex items-center gap-2 font-bold text-slate-800">
                <Wallet className="h-5 w-5 text-teal-600" />
                {isBn ? 'ভাড়ার সামর্থ্য' : 'Rent you can afford'}
              </h2>
            </CardHeader>
            <CardBody className="space-y-4">
              <Input
                id="budget-income"
                label={isBn ? 'মাসিক আয়' : 'Monthly income'}
                inputMode="numeric"
                autoComplete="off"
                placeholder="0"
                leftElement="৳"
                value={income}
                onChange={(e) => setIncome(sanitizeTaka(e.target.value))}
                hint={
                  isBn
                    ? 'আয়ের তথ্য কোথাও পাঠানো বা সেভ করা হয় না।'
                    : 'Your income is never sent or saved.'
                }
              />

              {incomeAmount > 0 && (
                <>
                  <div className="rounded-xl bg-teal-50 p-4">
                    <p className="text-sm text-slate-600">
                      {isBn
                        ? `আয়ের ${RENT_LIMIT_PERCENT}% হিসেবে সর্বোচ্চ ভাড়া`
                        : `Highest rent at ${RENT_LIMIT_PERCENT}% of income`}
                    </p>
                    <p className="text-2xl font-extrabold text-teal-700" data-testid="budget-affordable">
                      {taka(affordableRent)}
                    </p>
                  </div>

                  {summary.rent > 0 && (
                    <p
                      data-testid="budget-verdict"
                      className={`flex items-start gap-2 rounded-xl p-3 text-sm ${
                        withinLimit ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {withinLimit ? (
                        <CheckCircle2 className="h-4 w-4 mt-0.5 shrink-0" />
                      ) : (
                        <Info className="h-4 w-4 mt-0.5 shrink-0" />
                      )}
                      <span>
                        {withinLimit
                          ? isBn
                            ? `এই ভাড়া আপনার আয়ের ${rentShare}%, সাধ্যের মধ্যে আছে।`
                            : `This rent is ${rentShare}% of your income, within the guideline.`
                          : isBn
                            ? `এই ভাড়া আপনার আয়ের ${rentShare}%, সীমার চেয়ে ${taka(summary.rent - affordableRent)} বেশি।`
                            : `This rent is ${rentShare}% of your income, ${taka(summary.rent - affordableRent)} over the guideline.`}
                      </span>
                    </p>
                  )}

                  {summary.total > 0 && (
                    <div className="flex items-center justify-between text-sm">
                      <span className="text-slate-600">
                        {remaining >= 0
                          ? isBn
                            ? 'সব খরচের পর থাকবে'
                            : 'Left after all costs'
                          : isBn
                            ? 'আয়ের চেয়ে খরচ বেশি'
                            : 'Costs exceed income by'}
                      </span>
                      <span
                        data-testid="budget-remaining"
                        className={`font-bold ${remaining >= 0 ? 'text-slate-800' : 'text-rose-600'}`}
                      >
                        {taka(Math.abs(remaining))}
                      </span>
                    </div>
                  )}

                  {affordableRent > 0 && (
                    <Button type="button" className="w-full" onClick={() => setSearchedRent(affordableRent)}>
                      <Search className="h-4 w-4" />
                      {isBn ? 'সাধ্যের মধ্যে বাসা দেখুন' : 'Show homes I can afford'}
                    </Button>
                  )}
                </>
              )}

              <p className="text-xs text-slate-500">
                {isBn
                  ? `${RENT_LIMIT_PERCENT}% একটি সাধারণ নিয়ম, বাধ্যতামূলক নয়। বাসা খুঁজতে শুধু সর্বোচ্চ ভাড়ার অঙ্কটি ব্যবহার হয়।`
                  : `The ${RENT_LIMIT_PERCENT}% rule is a common guideline, not a requirement. Finding homes uses only the highest-rent figure.`}
              </p>
            </CardBody>
          </Card>
        </div>
      </div>

      {showMatches && (
        <section className="mt-10" aria-live="polite">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <h2 className="text-lg font-bold text-slate-800">
              {isBn ? `${taka(affordableRent)} বা তার কম ভাড়ার বাসা` : `Homes at ${taka(affordableRent)} or less`}
            </h2>
            {(matches?.totalCount ?? 0) > 0 && (
              <button
                type="button"
                onClick={handleViewAll}
                className="text-sm font-semibold text-teal-700 hover:underline cursor-pointer"
              >
                {isBn ? `সব ${matches!.totalCount}টি দেখুন` : `View all ${matches!.totalCount}`}
              </button>
            )}
          </div>

          {isFetching && !matches ? (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> {isBn ? 'বাসা খোঁজা হচ্ছে...' : 'Finding homes...'}
            </p>
          ) : matches?.apiOffline ? (
            <p className="text-sm text-rose-600">
              {isBn
                ? 'বাসার তালিকা আনা যায়নি। ইন্টারনেট দেখে আবার চেষ্টা করুন।'
                : 'Could not load homes. Check your connection and try again.'}
            </p>
          ) : matches?.items.length ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {matches.items.map((p) => (
                <li key={p.id}>
                  <Link
                    to={`/property/${p.id}`}
                    className="block h-full rounded-2xl border border-slate-200 bg-white p-4 hover:border-teal-300 hover:shadow-md transition-all"
                  >
                    <p className="font-semibold text-slate-800 truncate">{p.title}</p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                      <MapPin className="h-3 w-3 shrink-0" /> {p.area}, {p.city}
                    </p>
                    <p className="mt-3 text-lg font-bold text-teal-700">
                      {taka(p.baseRent)}
                      <span className="text-xs font-normal text-slate-500">
                        {isBn ? ' / মাস' : ' / month'} · {percentOf(p.baseRent, incomeAmount)}%{' '}
                        {isBn ? 'আয়ের' : 'of income'}
                      </span>
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-600">
              {isBn ? 'এই বাজেটে এখন কোনো বাসা নেই।' : 'No homes are listed within this budget right now.'}
            </p>
          )}
        </section>
      )}
    </div>
  );
};
