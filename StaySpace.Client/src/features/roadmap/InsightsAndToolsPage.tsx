import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BarChart3, Calculator, Compass, Mic, Users, WifiOff, Trash2 } from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { StatusState } from '../../components/ui/StatusState';
import { listOfflineListings, removeOfflineListing, type OfflineSavedListing } from '../../lib/offlineListingsDb';

interface RentalIndexRow {
  area: string;
  city: string;
  listingCount: number;
  hasSufficientData: boolean;
  medianRentBdt?: number;
  minRentBdt?: number;
  maxRentBdt?: number;
  periodLabel: string;
}

interface CommuteRow {
  propertyId: string;
  propertyTitle: string;
  area: string;
  baseRent: number;
  destinationName: string;
  distanceKm: number;
  estimatedDriveMinutes: number;
  estimatedTransitMinutes: number;
}

interface RoommateMatch {
  profileId: string;
  displayName: string;
  preferredArea: string;
  maxBudget: number;
  sleepSchedule: string;
  smokingPolicy: string;
  compatibilityScore: number;
  scoreBreakdown: string[];
}

export const InsightsAndToolsPage: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuthStore();

  const [indexRows, setIndexRows] = useState<RentalIndexRow[]>([]);
  const [commutes, setCommutes] = useState<CommuteRow[]>([]);
  const [destination, setDestination] = useState('diu');
  const [loading, setLoading] = useState(true);

  // Real Cost Calculator
  const [rent, setRent] = useState(8000);
  const [utilities, setUtilities] = useState(1800);
  const [commuteCost, setCommuteCost] = useState(2200);
  const [food, setFood] = useState(5000);

  // 30% Rent Affordability (strictly client-side — income NEVER sent to backend)
  const [monthlyIncome, setMonthlyIncome] = useState(35000);
  const recommendedMaxRent = Math.round(Math.max(0, monthlyIncome) * 0.3);

  // Bangla Voice Search
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');

  // Roommate matching
  const [matches, setMatches] = useState<RoommateMatch[]>([]);
  const [rmOptIn, setRmOptIn] = useState(true);
  const [rmArea, setRmArea] = useState('Dhanmondi');
  const [rmBudget, setRmBudget] = useState(8000);

  // Offline IndexedDB saved listings
  const [offlineItems, setOfflineItems] = useState<OfflineSavedListing[]>([]);

  useEffect(() => {
    listOfflineListings().then(setOfflineItems).catch(() => {});
  }, []);

  useEffect(() => {
    Promise.all([
      apiClient.get('/client/insights/rental-index?minSampleSize=2'),
      apiClient.get(`/client/insights/commute?destination=${encodeURIComponent(destination)}`),
    ])
      .then(([idxRes, comRes]) => {
        setIndexRows(idxRes.data?.data ?? []);
        setCommutes(comRes.data?.data ?? []);
      })
      .finally(() => setLoading(false));
  }, [destination]);

  const handleBanglaVoice = () => {
    const SpeechRec = (window as unknown as { webkitSpeechRecognition?: new () => unknown; SpeechRecognition?: new () => unknown })
      .SpeechRecognition || (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) {
      toast.error('Voice search is not supported in this browser. Use text search instead.');
      return;
    }
    const rec = new SpeechRec() as {
      lang: string;
      onstart: () => void;
      onend: () => void;
      onerror: () => void;
      onresult: (e: { results: { 0: { 0: { transcript: string } } } }) => void;
      start: () => void;
    };
    rec.lang = 'bn-BD';
    rec.onstart = () => setVoiceListening(true);
    rec.onend = () => setVoiceListening(false);
    rec.onerror = () => {
      setVoiceListening(false);
      toast.error('Could not capture voice input.');
    };
    rec.onresult = (e) => {
      const text = e.results[0][0].transcript;
      setVoiceTranscript(text);
      navigate(`/search?q=${encodeURIComponent(text)}`);
    };
    rec.start();
  };

  const handleSaveRoommate = async () => {
    if (!isAuthenticated) {
      toast.error('Please sign in to opt into Roommate Matching.');
      return;
    }
    try {
      await apiClient.put('/client/roommates/profile', {
        isOptedIn: rmOptIn,
        preferredArea: rmArea,
        maxBudget: rmBudget,
        sleepSchedule: 'Flexible',
        foodPreference: 'Halal',
        smokingPolicy: 'NoSmoking',
        studyWorkMode: 'Quiet',
        cleanlinessLevel: 4,
      });
      const res = await apiClient.get('/client/roommates/matches');
      setMatches(res.data?.data ?? []);
      toast.success('Roommate preferences saved & matches updated.');
    } catch {
      toast.error('Failed to update roommate profile.');
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Bangladesh Rental Insights &amp; Smart Tools</h1>
          <p className="text-sm text-slate-500 mt-1">
            Area median rent index, commute estimator, real cost &amp; 30% affordability calculators, Bangla voice search, and roommate matching.
          </p>
        </div>
        <Button variant="outline" onClick={handleBanglaVoice} disabled={voiceListening}>
          <Mic className="h-4 w-4 text-teal-600" /> {voiceListening ? 'Listening (বাংলা)...' : 'Bangla Voice Search'}
        </Button>
      </div>
      {voiceTranscript && <p className="text-xs text-teal-700">Captured voice query: &ldquo;{voiceTranscript}&rdquo;</p>}

      {/* Calculators Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex items-center gap-2">
            <Calculator className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-800">Real Monthly Cost Calculator (BDT)</h2>
          </CardHeader>
          <CardBody className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <label>Rent (৳)<input type="number" value={rent} onChange={(e) => setRent(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5" /></label>
              <label>Utilities (৳)<input type="number" value={utilities} onChange={(e) => setUtilities(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5" /></label>
              <label>Commute (৳)<input type="number" value={commuteCost} onChange={(e) => setCommuteCost(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5" /></label>
              <label>Food (৳)<input type="number" value={food} onChange={(e) => setFood(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-2.5 py-1.5" /></label>
            </div>
            <div className="rounded-xl bg-teal-50 border border-teal-200 p-3 flex items-center justify-between">
              <span className="font-semibold text-teal-900">Estimated Total Monthly Living Cost</span>
              <span className="text-lg font-black text-teal-700">৳{(rent + utilities + commuteCost + food).toLocaleString()}</span>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-bold text-slate-800">30% Rent Affordability Guideline</h2>
          </CardHeader>
          <CardBody className="space-y-3 text-xs">
            <label className="block">
              Monthly Take-Home Income (BDT — stays in your browser, never saved)
              <input
                type="number"
                min={0}
                value={monthlyIncome}
                onChange={(e) => setMonthlyIncome(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              />
            </label>
            <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3 flex items-center justify-between">
              <span className="font-semibold text-indigo-900">Recommended Max Rent (30%)</span>
              <span className="text-lg font-black text-indigo-700">৳{recommendedMaxRent.toLocaleString()}/mo</span>
            </div>
            <Button size="sm" onClick={() => navigate(`/search?maxRent=${recommendedMaxRent}`)}>
              Browse Listings Under ৳{recommendedMaxRent.toLocaleString()}
            </Button>
          </CardBody>
        </Card>
      </div>

      {/* Area Rental Index & Commute */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-teal-600" />
            <h2 className="text-base font-bold text-slate-800">Area-Based Median Rental Index</h2>
          </CardHeader>
          <CardBody>
            {loading ? (
              <StatusState variant="loading" message="Loading area median rental statistics..." />
            ) : indexRows.length === 0 ? (
              <StatusState variant="empty" title="No Area Data Yet" message="Verified area rental index will appear as listings are approved." />
            ) : (
              <div className="space-y-2 text-xs">
                {indexRows.map((r) => {
                  const slug = r.area.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
                  return (
                    <Link
                      key={`${r.area}-${r.city}`}
                      to={`/area/${slug}`}
                      className="flex items-center justify-between rounded-xl border border-slate-200 p-3 hover:border-teal-300 hover:bg-teal-50/30 transition-colors"
                    >
                      <div>
                        <p className="font-bold text-slate-800">{r.area}, {r.city}</p>
                        <p className="text-slate-500">{r.listingCount} active listing(s) · {r.periodLabel}</p>
                      </div>
                      {r.hasSufficientData && r.medianRentBdt != null ? (
                        <span className="font-black text-teal-700">Median ৳{r.medianRentBdt.toLocaleString()}</span>
                      ) : (
                        <Badge variant="neutral">Insufficient Data</Badge>
                      )}
                    </Link>
                  );
                })}
              </div>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-teal-600" />
              <h2 className="text-base font-bold text-slate-800">Commute Distance Estimator</h2>
            </div>
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs"
            >
              <option value="diu">Daffodil International Univ (DIU)</option>
              <option value="du">University of Dhaka (DU)</option>
              <option value="buet">BUET (Palashi)</option>
              <option value="nsu">NSU (Bashundhara)</option>
              <option value="gulshan">Gulshan 2</option>
              <option value="motijheel">Motijheel</option>
            </select>
          </CardHeader>
          <CardBody className="space-y-2 text-xs">
            {commutes.slice(0, 6).map((c) => (
              <div key={c.propertyId} className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                <div className="min-w-0 pr-2">
                  <p className="font-bold text-slate-800 truncate">{c.propertyTitle}</p>
                  <p className="text-slate-500">{c.area} · ৳{c.baseRent.toLocaleString()}/mo</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-bold text-teal-700">{c.distanceKm} km</p>
                  <p className="text-[11px] text-slate-500">~{c.estimatedDriveMinutes}m drive</p>
                </div>
              </div>
            ))}
          </CardBody>
        </Card>
      </div>

      {/* Opt-In Roommate Matching */}
      <Card>
        <CardHeader className="flex items-center gap-2">
          <Users className="h-5 w-5 text-teal-600" />
          <h2 className="text-base font-bold text-slate-800">Opt-In Roommate Matching (0–100 Compatibility)</h2>
        </CardHeader>
        <CardBody className="space-y-4 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-1.5 font-medium">
              <input type="checkbox" checked={rmOptIn} onChange={(e) => setRmOptIn(e.target.checked)} /> Opt in to matching
            </label>
            <input value={rmArea} onChange={(e) => setRmArea(e.target.value)} placeholder="Preferred Area" className="rounded-lg border border-slate-200 px-2.5 py-1.5" />
            <input type="number" value={rmBudget} onChange={(e) => setRmBudget(Number(e.target.value))} placeholder="Max Budget" className="w-32 rounded-lg border border-slate-200 px-2.5 py-1.5" />
            <Button size="sm" onClick={handleSaveRoommate}>Save &amp; Find Matches</Button>
          </div>
          {matches.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {matches.map((m) => (
                <div key={m.profileId} className="rounded-xl border border-slate-200 p-3 space-y-1">
                  <div className="flex items-center justify-between">
                    <strong className="text-slate-800">{m.displayName}</strong>
                    <Badge variant="success">{m.compatibilityScore}/100 Match</Badge>
                  </div>
                  <p className="text-slate-500">{m.preferredArea} · Max ৳{m.maxBudget.toLocaleString()} · {m.smokingPolicy}</p>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>

      {/* Offline Saved Listings (IndexedDB) */}
      <Card>
        <CardHeader className="flex items-center gap-2">
          <WifiOff className="h-5 w-5 text-teal-600" />
          <h2 className="text-base font-bold text-slate-800">Offline Saved Listings (IndexedDB · 7-Day Cache)</h2>
        </CardHeader>
        <CardBody className="text-xs">
          {offlineItems.length === 0 ? (
            <StatusState
              variant="empty"
              title="No Listings Saved Offline Yet"
              message="Tap the offline save icon on any property detail page to access it without internet. Only public listing fields are stored."
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {offlineItems.map((item) => (
                <div key={item.id} className="flex items-center justify-between rounded-xl border border-slate-200 p-3 gap-3">
                  <Link to={`/property/${item.id}`} className="min-w-0 flex-1 hover:text-teal-700">
                    <p className="font-bold text-slate-800 truncate">{item.title}</p>
                    <p className="text-slate-500">
                      {item.area}, {item.city} · ৳{item.baseRent.toLocaleString()}/mo
                    </p>
                  </Link>
                  <button
                    type="button"
                    aria-label="Remove offline listing"
                    onClick={async () => {
                      await removeOfflineListing(item.id);
                      setOfflineItems((prev) => prev.filter((x) => x.id !== item.id));
                      toast.success('Removed from offline cache.');
                    }}
                    className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
};

export default InsightsAndToolsPage;
