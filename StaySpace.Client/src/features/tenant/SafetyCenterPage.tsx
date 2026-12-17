import React from 'react';
import { useTr } from '../../lib/tr';
import {
  AlertOctagon,
  CheckCircle2,
  Clock,
  HeartHandshake,
  Loader2,
  MapPin,
  MessageCircle,
  Send,
  ShieldAlert,
  ShieldCheck,
  Timer,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { HoldButton } from '../../components/ui/HoldButton';
import { Button } from '../../components/ui/Button';
import apiClient from '../../lib/apiClient';
import { useI18nStore } from '../../store/i18nStore';

interface SafetyProfile {
  trustedContact1Name: string;
  trustedContact1Phone: string;
  trustedContact1Email?: string;
  trustedContact2Name?: string;
  trustedContact2Phone?: string;
  trustedContact2Email?: string;
  shareLocationWithConsent: boolean;
  soloModeEnabled: boolean;
  defaultCheckInMinutes: number;
}

interface SafetyCheckIn {
  id: string;
  destinationLabel: string;
  startedAt: string;
  expectedCheckInAt: string;
  status: string;
  remainingSeconds: number;
}

interface SosAlert {
  id: string;
  triggeredVia: string;
  latitude?: number;
  longitude?: number;
  message: string;
  whatsAppShareUrl?: string;
  telegramShareUrl?: string;
  contactsNotified?: number;
  status: string;
  createdAt: string;
  adminNote?: string;
}

export const SafetyCenterPage: React.FC = () => {
  const tr = useTr();
  const { lang } = useI18nStore();
  const [loading, setLoading] = React.useState(true);
  const [savingProfile, setSavingProfile] = React.useState(false);
  const [timerBusy, setTimerBusy] = React.useState(false);
  const [sosBusy, setSosBusy] = React.useState(false);

  const [profile, setProfile] = React.useState<SafetyProfile>({
    trustedContact1Name: '',
    trustedContact1Phone: '',
    trustedContact1Email: '',
    trustedContact2Name: '',
    trustedContact2Phone: '',
    trustedContact2Email: '',
    shareLocationWithConsent: false,
    soloModeEnabled: true,
    defaultCheckInMinutes: 60,
  });

  const [activeCheckIn, setActiveCheckIn] = React.useState<SafetyCheckIn | null>(null);
  const [alerts, setAlerts] = React.useState<SosAlert[]>([]);
  const [countdown, setCountdown] = React.useState(0);

  const [destination, setDestination] = React.useState('Evening Return to Residence');
  const [durationMins, setDurationMins] = React.useState(30);
  const [sosNote, setSosNote] = React.useState('');
  const [latestAlert, setLatestAlert] = React.useState<SosAlert | null>(null);

  const [emailAlertsOn, setEmailAlertsOn] = React.useState(false);

  const loadSafety = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await apiClient.get('/client/safety/status');
      const d = res.data?.data ?? res.data;
      if (d?.profile) {
        setProfile({
          trustedContact1Name: d.profile.trustedContact1Name || '',
          trustedContact1Phone: d.profile.trustedContact1Phone || '',
          trustedContact1Email: d.profile.trustedContact1Email || '',
          trustedContact2Name: d.profile.trustedContact2Name || '',
          trustedContact2Phone: d.profile.trustedContact2Phone || '',
          trustedContact2Email: d.profile.trustedContact2Email || '',
          shareLocationWithConsent: Boolean(d.profile.shareLocationWithConsent),
          soloModeEnabled: d.profile.soloModeEnabled ?? true,
          defaultCheckInMinutes: d.profile.defaultCheckInMinutes || 60,
        });
      }
      setEmailAlertsOn(Boolean(d?.emailAlertsOn));
      setActiveCheckIn(d?.activeCheckIn || null);
      setCountdown(d?.activeCheckIn?.remainingSeconds ?? 0);
      setAlerts(d?.recentAlerts || []);
    } catch {
      toast.error(tr("Failed to load Safety Center."));
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadSafety();
  }, [loadSafety]);

  React.useEffect(() => {
    if (!activeCheckIn || countdown <= 0) return;
    const t = setInterval(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [activeCheckIn, countdown]);

  const requestConsentedCoordinates = (): Promise<{ lat?: number; lng?: number }> => {
    if (!profile.shareLocationWithConsent || typeof navigator === 'undefined' || !navigator.geolocation) {
      return Promise.resolve({});
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => resolve({}),
        { enableHighAccuracy: true, timeout: 4500 },
      );
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingProfile(true);
      await apiClient.put('/client/safety/profile', profile);
      toast.success(lang === 'bn' ? 'বিশ্বস্ত যোগাযোগ সেভ হয়েছে!' : 'Trusted contacts & preferences saved!');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Could not save safety profile."));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleStartTimer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setTimerBusy(true);
      const coords = await requestConsentedCoordinates();
      const res = await apiClient.post('/client/safety/check-in/start', {
        destinationLabel: destination,
        durationMinutes: Number(durationMins) || 30,
        locationConsentGranted: profile.shareLocationWithConsent,
        latitude: coords.lat,
        longitude: coords.lng,
      });
      toast.success(tr("Safe arrival check-in timer activated!"));
      const created = res.data?.data;
      setActiveCheckIn(created);
      setCountdown(created?.remainingSeconds ?? Number(durationMins) * 60);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Could not start timer."));
    } finally {
      setTimerBusy(false);
    }
  };

  const handleConfirmOk = async () => {
    if (!activeCheckIn) return;
    try {
      setTimerBusy(true);
      await apiClient.post(`/client/safety/check-in/${activeCheckIn.id}/confirm-ok`);
      toast.success(lang === 'bn' ? 'অনেক ভালো! চেক-ইন সম্পন্ন হয়েছে।' : 'Confirmed safe! Timer closed.');
      setActiveCheckIn(null);
      setCountdown(0);
    } catch {
      toast.error(tr("Failed to confirm check-in."));
    } finally {
      setTimerBusy(false);
    }
  };

  const handleTriggerSos = async () => {
    try {
      setSosBusy(true);
      const coords = await requestConsentedCoordinates();
      const res = await apiClient.post('/client/safety/sos', {
        locationConsentGranted: profile.shareLocationWithConsent,
        latitude: coords.lat,
        longitude: coords.lng,
        note: sosNote.trim() || undefined,
      });
      const created: SosAlert = res.data?.data;
      setLatestAlert(created);
      const count = created?.contactsNotified ?? 0;
      toast.success(
        lang === 'bn'
          ? count > 0
            ? `${count} জনকে ইমেইল গেছে। এখন WhatsApp বা Telegram-এও পাঠান।`
            : 'SOS রেকর্ড হয়েছে। এখনই WhatsApp বা Telegram-এ পাঠান।'
          : count > 0
          ? `${count} contact(s) emailed. Now share it on WhatsApp or Telegram too.`
          : 'SOS recorded. Share it now on WhatsApp or Telegram.',
      );
      await loadSafety();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Could not trigger SOS."));
    } finally {
      setSosBusy(false);
    }
  };

  const fmtCountdown = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 bg-white rounded-2xl border border-slate-100">
        <Loader2 className="h-8 w-8 animate-spin text-rose-600 mb-3" />
        <p className="text-sm text-slate-500">{tr("Loading Women & Solo Safety Mode...")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div>
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 text-rose-600" />
          <h1 className="text-2xl font-bold text-slate-800">
            {lang === 'bn' ? 'উইমেন ও সোলো সেফটি মোড (SOS)' : 'Women & Solo Safety Mode'}
          </h1>
        </div>
        <p className="text-sm text-slate-500 mt-1">
          {lang === 'bn'
            ? 'সেফ চেক-ইন টাইমার, বিশ্বস্ত পরিচিতি এবং সম্মতিভিত্তিক লোকেশনসহ এক-ট্যাপ WhatsApp / Telegram SOS।'
            : 'Time-boxed safe arrival check-in, trusted contacts, and consent-based one-tap WhatsApp / Telegram SOS.'}
        </p>
      </div>

      {/* Giant One-Tap SOS Hero */}
      <div className="rounded-3xl border border-rose-200 bg-gradient-to-br from-rose-600 via-rose-700 to-red-700 text-white p-6 shadow-md space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider">
              <AlertOctagon className="h-3.5 w-3.5" /> {' '}{tr("Zero-Cost Emergency Alert")}
            </span>
            <h2 className="text-xl font-black">
              {lang === 'bn' ? 'এক-ট্যাপ SOS জরুরি অ্যালার্ট' : 'One-Tap SOS Alert'}
            </h2>
            <p className="text-xs text-rose-100 max-w-xl">
              {tr("Location is captured ONLY on SOS press or timer expiry when your location consent toggle is ON. Instant WhatsApp/Telegram location links open without SMS charges.")}
            </p>
          </div>
          <div className="shrink-0 space-y-2 text-center">
            <HoldButton disabled={sosBusy} onHeld={() => void handleTriggerSos()} className="w-full rounded-xl bg-white px-6 py-4 text-base font-black text-rose-700 shadow-lg cursor-pointer disabled:opacity-60">
              <ShieldAlert className="h-5 w-5" />
              {lang === 'bn' ? '৩ সেকেন্ড চেপে ধরুন' : 'Hold for 3 seconds'}
            </HoldButton>
            <a href="tel:999" className="block rounded-xl border border-white/60 px-6 py-3 text-base font-bold text-white hover:bg-white/15">{lang === 'bn' ? '৯৯৯-এ কল করুন' : 'Call 999'}</a>
          </div>
        </div>

        <input
          type="text"
          value={sosNote}
          onChange={(e) => setSosNote(e.target.value)}
          placeholder={tr("Optional emergency message (e.g., Floor 3 staircase felt unsafe / Need immediate callback)...")}
          className="w-full rounded-xl bg-white/15 border border-white/25 px-3.5 py-2 text-xs text-white placeholder:text-rose-100 outline-none"
        />

        {latestAlert && (
          <div className="rounded-2xl bg-white text-slate-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs">
              <p className="font-bold text-rose-700">{tr("SOS Alert Recorded in StaySpace Safety Desk")}</p>
              <p className="text-slate-600 mt-0.5">
                {latestAlert.latitude
                  ? `Consented GPS: ${latestAlert.latitude.toFixed(4)}, ${latestAlert.longitude?.toFixed(4)}`
                  : tr("Alert dispatched without GPS (consent toggle off or unavailable).")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {latestAlert.whatsAppShareUrl && (
                <a
                  href={latestAlert.whatsAppShareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-4 w-4" /> {' '}{tr("Send via WhatsApp")}
                </a>
              )}
              {latestAlert.telegramShareUrl && (
                <a
                  href={latestAlert.telegramShareUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-sky-700"
                >
                  <Send className="h-4 w-4" /> {' '}{tr("Send via Telegram")}
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Safe Arrival Check-In Timer */}
        <Card>
          <CardBody className="space-y-4">
            <div className="flex items-center gap-2">
              <Timer className="h-5 w-5 text-teal-600" />
              <h3 className="text-base font-bold text-slate-800">
                {lang === 'bn' ? 'নিরাপদ চেক-ইন টাইমার' : 'Safe Check-In Timer'}
              </h3>
            </div>

            {activeCheckIn ? (
              <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-5 space-y-4 text-center">
                <Badge variant={countdown > 0 ? 'info' : 'danger'}>
                  {countdown > 0 ? tr("Timer Active") : tr("Timer Expired — Escalating SOS")}
                </Badge>
                <p className="text-sm font-bold text-slate-800">{activeCheckIn.destinationLabel}</p>
                <p className="text-4xl font-black font-mono text-teal-700">{fmtCountdown(countdown)}</p>
                <p className="text-xs text-slate-500">
                  {tr("Tap “I am OK” before timer hits 00:00 to confirm safe arrival.")}
                </p>
                <div className="flex gap-2 justify-center">
                  <Button variant="primary" loading={timerBusy} onClick={handleConfirmOk}>
                    <CheckCircle2 className="h-4 w-4" />
                    {lang === 'bn' ? 'আমি ঠিক আছি (I am OK)' : 'I am OK'}
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleStartTimer} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{tr("Trip / Activity Label")}</label>
                  <input
                    type="text"
                    value={destination}
                    onChange={(e) => setDestination(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">{tr("Check-In Duration (Minutes)")}</label>
                  <select
                    value={durationMins}
                    onChange={(e) => setDurationMins(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    {[5, 15, 30, 45, 60, 90, 120].map((m) => (
                      <option key={m} value={m}>
                        {m} {' '}{tr("minutes")}
                      </option>
                    ))}
                  </select>
                </div>
                <Button type="submit" className="w-full" loading={timerBusy}>
                  <Clock className="h-4 w-4" /> {' '}{tr("Start Check-In Timer")}
                </Button>
              </form>
            )}
          </CardBody>
        </Card>

        {/* Trusted Contacts & Location Consent */}
        <Card>
          <CardBody className="space-y-4">
            <div className="flex items-center gap-2">
              <HeartHandshake className="h-5 w-5 text-indigo-600" />
              <h3 className="text-base font-bold text-slate-800">{tr("Trusted Contacts & Privacy Consent")}</h3>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder={tr("Primary Contact Name (e.g., Mother)")}
                  value={profile.trustedContact1Name}
                  onChange={(e) => setProfile({ ...profile, trustedContact1Name: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
                <input
                  type="tel"
                  placeholder={tr("WhatsApp / Phone (017...)")}
                  value={profile.trustedContact1Phone}
                  onChange={(e) => setProfile({ ...profile, trustedContact1Phone: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                  required
                />
                {emailAlertsOn && (
                  <input
                    type="email"
                    placeholder={lang === 'bn' ? 'তাঁর ইমেইল (বিপদে নিজে থেকে যাবে)' : 'Their email (alerted automatically)'}
                    value={profile.trustedContact1Email || ''}
                    onChange={(e) => setProfile({ ...profile, trustedContact1Email: e.target.value })}
                    className="col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="text"
                  placeholder={tr("Secondary Contact Name (optional)")}
                  value={profile.trustedContact2Name || ''}
                  onChange={(e) => setProfile({ ...profile, trustedContact2Name: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <input
                  type="tel"
                  placeholder={tr("Secondary Phone (optional)")}
                  value={profile.trustedContact2Phone || ''}
                  onChange={(e) => setProfile({ ...profile, trustedContact2Phone: e.target.value })}
                  className="rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                {emailAlertsOn && (
                  <input
                    type="email"
                    placeholder={lang === 'bn' ? 'দ্বিতীয় জনের ইমেইল (ঐচ্ছিক)' : 'Second email (optional)'}
                    value={profile.trustedContact2Email || ''}
                    onChange={(e) => setProfile({ ...profile, trustedContact2Email: e.target.value })}
                    className="col-span-2 rounded-xl border border-slate-200 px-3 py-2 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                )}
              </div>
              <p className="text-xs text-slate-600">
                {!emailAlertsOn
                  ? lang === 'bn'
                    ? 'সাইট নিজে থেকে কাউকে খবর পাঠায় না। SOS চাপার পর WhatsApp বা Telegram বাটনে চাপ দিয়ে পাঠাতে হবে। জরুরি বিপদে ৯৯৯-এ কল করুন।'
                    : 'Nobody is alerted automatically. After pressing SOS, send it yourself with the WhatsApp or Telegram button. In immediate danger, call 999.'
                  : lang === 'bn'
                  ? 'টাইমার শেষ হওয়ার আগে "আমি ঠিক আছি" না চাপলে, অথবা SOS চাপলে, এই ইমেইলে খবর যাবে। জরুরি বিপদে ৯৯৯-এ কল করুন।'
                  : 'These emails get a message if the timer runs out or you press SOS. In immediate danger, call 999.'}
              </p>

              <label className="flex items-start gap-2 rounded-xl bg-slate-50 border border-slate-100 p-3 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={profile.shareLocationWithConsent}
                  onChange={(e) => setProfile({ ...profile, shareLocationWithConsent: e.target.checked })}
                  className="mt-0.5 rounded border-slate-300 text-teal-600"
                />
                <span>
                  <strong>{tr("Consent to attach GPS location ONLY on SOS or expired timer")}</strong> {' '}{tr("(never tracked continuously in background).")}
                </span>
              </label>

              <Button type="submit" variant="outline" className="w-full" loading={savingProfile}>
                {tr("Save Safety Contacts")}
              </Button>
            </form>
          </CardBody>
        </Card>
      </div>

      {/* Recent SOS Log */}
      {alerts.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-bold text-slate-700 uppercase tracking-wide">{tr("Recent Safety Alert Log")}</h3>
          <div className="space-y-2">
            {alerts.map((a) => (
              <Card key={a.id}>
                <CardBody className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge variant={a.status === 'Resolved' ? 'success' : 'danger'}>{a.status}</Badge>
                      <span className="font-bold text-slate-800">{a.triggeredVia}</span>
                      <span className="text-slate-400">{new Date(a.createdAt).toLocaleString()}</span>
                    </div>
                    <p className="text-slate-600 mt-1">{a.message}</p>
                    {a.latitude && (
                      <p className="text-[11px] text-teal-700 flex items-center gap-1 mt-0.5">
                        <MapPin className="h-3 w-3" /> {a.latitude.toFixed(5)}, {a.longitude?.toFixed(5)}
                      </p>
                    )}
                  </div>
                  {a.whatsAppShareUrl && (
                    <a
                      href={a.whatsAppShareUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="text-xs font-bold text-emerald-700 hover:underline shrink-0"
                    >
                      {tr("WhatsApp Link →")}
                    </a>
                  )}
                </CardBody>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
