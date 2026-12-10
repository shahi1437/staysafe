import React, { useEffect, useMemo, useState } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  Clock,
  Users,
  Plus,
  Trash2,
  Star,
  Copy,
  MessageCircle,
  MessageSquare,
  MapPin,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Edit2,
  Link2Off,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Badge } from '../../components/ui/Badge';
import apiClient from '../../lib/apiClient';

interface EmergencyContact {
  id: string;
  fullName: string;
  relationship: string;
  phone: string;
  email?: string;
  isPrimary: boolean;
}

interface LegacyContact {
  fullName: string;
  phone: string;
}

interface NotificationDelivery {
  channel: string;
  status: string;
  recipientsCount: number;
  detail?: string;
}

interface SafetyCheckIn {
  id: string;
  visitTitle: string;
  propertyId?: string;
  propertyTitle?: string;
  propertyArea?: string;
  shareToken?: string;
  shareLinkExpiresAt: string;
  isShareRevoked: boolean;
  durationMinutes: number;
  expectedCheckInAt: string;
  checkedInAt?: string;
  status: 'Active' | 'Safe' | 'Overdue' | 'SosTriggered' | 'Resolved';
  locationConsentGranted: boolean;
  lastKnownLatitude?: number;
  lastKnownLongitude?: number;
  escalatedAt?: string;
  sosTriggeredAt?: string;
  sosNote?: string;
  notificationDeliveries: NotificationDelivery[];
  resolvedAt?: string;
  resolutionNote?: string;
  createdAt: string;
}

const statusBadge = (status: SafetyCheckIn['status']) => {
  switch (status) {
    case 'Active':
      return <Badge variant="info">Active Timer</Badge>;
    case 'Safe':
      return <Badge variant="success">Marked Safe</Badge>;
    case 'Overdue':
      return <Badge variant="warning">Overdue</Badge>;
    case 'SosTriggered':
      return <Badge variant="danger">SOS Triggered</Badge>;
    case 'Resolved':
      return <Badge variant="neutral">Resolved</Badge>;
  }
};

export const SafetyHubPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [legacyContact, setLegacyContact] = useState<LegacyContact | null>(null);
  const [checkIns, setCheckIns] = useState<SafetyCheckIn[]>([]);
  const [lastShareToken, setLastShareToken] = useState<string | null>(null);

  // Check-in form
  const [visitTitle, setVisitTitle] = useState('');
  const [durationMinutes, setDurationMinutes] = useState<30 | 60 | 120>(60);
  const [includeLocation, setIncludeLocation] = useState(false);
  const [busyAction, setBusyAction] = useState(false);

  // Contact form
  const [editingContactId, setEditingContactId] = useState<string | null>(null);
  const [cName, setCName] = useState('');
  const [cRel, setCRel] = useState('Family');
  const [cPhone, setCPhone] = useState('');
  const [cEmail, setCEmail] = useState('');
  const [cPrimary, setCPrimary] = useState(false);
  const [savingContact, setSavingContact] = useState(false);

  // Local countdown ticker (runs in browser without polling backend)
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadAll = async () => {
    try {
      setLoading(true);
      const [cRes, chkRes] = await Promise.all([
        apiClient.get('/client/safety/contacts'),
        apiClient.get('/client/safety/check-ins'),
      ]);
      const cData = cRes.data?.data ?? cRes.data;
      setContacts(cData?.contacts ?? []);
      setLegacyContact(cData?.legacyProfileContact ?? null);
      setCheckIns(chkRes.data?.data ?? chkRes.data ?? []);
    } catch {
      toast.error('Failed to load Safety Hub data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const activeCheckIn = useMemo(
    () => checkIns.find((c) => c.status === 'Active') ?? null,
    [checkIns],
  );

  useEffect(() => {
    if (!activeCheckIn) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [activeCheckIn]);

  const remainingText = useMemo(() => {
    if (!activeCheckIn) return null;
    const diffSec = Math.floor((new Date(activeCheckIn.expectedCheckInAt).getTime() - nowMs) / 1000);
    if (diffSec <= 0) return 'Timer expired — awaiting check-in or escalation';
    const hrs = Math.floor(diffSec / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;
    return hrs > 0
      ? `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s remaining`
      : `${mins}m ${String(secs).padStart(2, '0')}s remaining`;
  }, [activeCheckIn, nowMs]);

  const requestOptionalCoords = async (): Promise<{ lat?: number; lng?: number; granted: boolean }> => {
    if (!includeLocation || typeof navigator === 'undefined' || !navigator.geolocation) {
      return { granted: false };
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, granted: true }),
        () => {
          toast('Location permission declined — continuing without GPS coordinates.');
          resolve({ granted: false });
        },
        { enableHighAccuracy: false, timeout: 6000 },
      );
    });
  };

  const handleStartCheckIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (visitTitle.trim().length < 3) {
      toast.error('Enter a visit title (at least 3 characters).');
      return;
    }
    try {
      setBusyAction(true);
      const loc = await requestOptionalCoords();
      const res = await apiClient.post('/client/safety/check-ins', {
        visitTitle: visitTitle.trim(),
        durationMinutes,
        locationConsentGranted: loc.granted,
        latitude: loc.lat,
        longitude: loc.lng,
      });
      const created: SafetyCheckIn = res.data?.data ?? res.data;
      if (created.shareToken) {
        setLastShareToken(created.shareToken);
      }
      setVisitTitle('');
      toast.success('Safety check-in timer started.');
      await loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not start safety check-in.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleExtend = async (id: string, mins: 15 | 30 | 60) => {
    try {
      setBusyAction(true);
      await apiClient.post(`/client/safety/check-ins/${id}/extend`, { additionalMinutes: mins });
      toast.success(`Extended timer by ${mins} minutes.`);
      await loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not extend timer.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleMarkSafe = async (id: string) => {
    try {
      setBusyAction(true);
      await apiClient.post(`/client/safety/check-ins/${id}/safe`);
      setLastShareToken(null);
      toast.success("Marked Safe! Glad you're safe.");
      await loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not mark safe.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleCancelCheckIn = async (id: string) => {
    try {
      setBusyAction(true);
      await apiClient.post(`/client/safety/check-ins/${id}/cancel`);
      setLastShareToken(null);
      toast.success('Safety timer cancelled and share link revoked.');
      await loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not cancel safety timer.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRevokeShare = async (id: string) => {
    try {
      setBusyAction(true);
      await apiClient.post(`/client/safety/check-ins/${id}/revoke-share`);
      setLastShareToken(null);
      toast.success('Share link revoked immediately.');
      await loadAll();
    } catch {
      toast.error('Could not revoke share link.');
    } finally {
      setBusyAction(false);
    }
  };

  const handleTriggerSos = async () => {
    try {
      setBusyAction(true);
      const loc = await requestOptionalCoords();
      const res = await apiClient.post('/client/safety/sos', {
        checkInId: activeCheckIn?.id,
        note: 'One-tap SOS triggered from Safety Hub.',
        locationConsentGranted: loc.granted,
        latitude: loc.lat,
        longitude: loc.lng,
      });
      const incident: SafetyCheckIn = res.data?.data ?? res.data;
      if (incident.shareToken) setLastShareToken(incident.shareToken);
      toast.error('SOS alert logged and administrators notified.');
      await loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Could not trigger SOS.');
    } finally {
      setBusyAction(false);
    }
  };

  const shareUrl = lastShareToken
    ? `${window.location.origin}/safety/share/${lastShareToken}`
    : null;

  const primaryContact = contacts.find((c) => c.isPrimary) ?? contacts[0] ?? null;

  const handleCopyShareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      toast.success('Safety share link copied.');
    } catch {
      toast.error('Copy failed. Please copy the link manually.');
    }
  };

  const handleSaveContact = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingContact(true);
      const payload = {
        fullName: cName.trim(),
        relationship: cRel.trim(),
        phone: cPhone.trim(),
        email: cEmail.trim() || undefined,
        isPrimary: cPrimary,
      };
      if (editingContactId) {
        await apiClient.put(`/client/safety/contacts/${editingContactId}`, payload);
        toast.success('Emergency contact updated.');
      } else {
        await apiClient.post('/client/safety/contacts', payload);
        toast.success('Trusted emergency contact added.');
      }
      setEditingContactId(null);
      setCName('');
      setCRel('Family');
      setCPhone('');
      setCEmail('');
      setCPrimary(false);
      await loadAll();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to save emergency contact.');
    } finally {
      setSavingContact(false);
    }
  };

  const handleDeleteContact = async (id: string) => {
    try {
      await apiClient.delete(`/client/safety/contacts/${id}`);
      toast.success('Contact removed.');
      await loadAll();
    } catch {
      toast.error('Could not delete contact.');
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-5xl">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-teal-600" />
            Women &amp; Solo Safety Hub
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Set visit check-in timers, manage up to 3 trusted emergency contacts, and share read-only visit status links.
          </p>
        </div>
        <Button
          variant="danger"
          size="lg"
          disabled={busyAction}
          onClick={handleTriggerSos}
          className="shrink-0"
        >
          <ShieldAlert className="h-4 w-4" /> One-Tap SOS Alert
        </Button>
      </div>

      {/* Active Timer or Start Check-In */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="h-5 w-5 text-teal-600" />
              <h2 className="text-base font-bold text-slate-800">
                {activeCheckIn ? 'Active Safety Check-In Timer' : 'Start Property Visit Check-In'}
              </h2>
            </div>
            {activeCheckIn && statusBadge(activeCheckIn.status)}
          </div>
        </CardHeader>
        <CardBody className="space-y-4">
          {activeCheckIn ? (
            <div className="space-y-4">
              <div className="rounded-xl bg-teal-50/70 border border-teal-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="font-bold text-slate-800">{activeCheckIn.visitTitle}</p>
                  <p className="text-xs text-slate-600 mt-1">
                    Expected check-in: {new Date(activeCheckIn.expectedCheckInAt).toLocaleString()}
                  </p>
                  <p className="text-sm font-mono font-bold text-teal-700 mt-1.5">{remainingText}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button variant="primary" disabled={busyAction} onClick={() => handleMarkSafe(activeCheckIn.id)}>
                    <CheckCircle2 className="h-4 w-4" /> I&apos;m Safe
                  </Button>
                  <Button variant="outline" size="sm" disabled={busyAction} onClick={() => handleExtend(activeCheckIn.id, 30)}>
                    +30 min
                  </Button>
                  <Button variant="outline" size="sm" disabled={busyAction} onClick={() => handleRevokeShare(activeCheckIn.id)}>
                    <Link2Off className="h-3.5 w-3.5" /> Revoke Link
                  </Button>
                  <Button variant="outline" size="sm" disabled={busyAction} onClick={() => handleCancelCheckIn(activeCheckIn.id)}>
                    Cancel Timer
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleStartCheckIn} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <Input
                    label="Visit Title"
                    placeholder="e.g. Visiting Dhanmondi Road 5 apartment"
                    value={visitTitle}
                    onChange={(e) => setVisitTitle(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700 block mb-1.5">Timer Duration</label>
                  <div className="grid grid-cols-3 gap-2">
                    {([30, 60, 120] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setDurationMinutes(m)}
                        className={`rounded-xl py-2.5 text-xs font-bold border transition-all ${
                          durationMinutes === m
                            ? 'border-teal-600 bg-teal-50 text-teal-800'
                            : 'border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        {m}m
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeLocation}
                  onChange={(e) => setIncludeLocation(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                />
                <span>
                  Include my one-time current GPS coordinates with explicit consent (optional — check-in and SOS work even if location is disabled; location is never tracked in the background when the browser is closed).
                </span>
              </label>

              <div className="flex justify-end">
                <Button type="submit" disabled={busyAction}>
                  <Clock className="h-4 w-4" /> Start {durationMinutes}-Min Safety Timer
                </Button>
              </div>
            </form>
          )}

          {shareUrl && (
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/60 p-4 space-y-2.5">
              <p className="text-xs font-bold text-indigo-900">
                One-Time Shareable Safety Link (expiring &amp; revocable, no phone/email/NID exposed):
              </p>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  className="flex-1 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs font-mono text-slate-700"
                />
                <Button type="button" variant="outline" size="sm" onClick={handleCopyShareLink}>
                  <Copy className="h-3.5 w-3.5" /> Copy
                </Button>
                <a
                  href={`https://wa.me/${primaryContact ? primaryContact.phone.replace(/\D/g, '') : ''}?text=${encodeURIComponent(`I started a StaySpace safety check-in. Track status here: ${shareUrl}`)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                </a>
                <a
                  href={`https://t.me/share/url?url=${encodeURIComponent(shareUrl)}&text=${encodeURIComponent('I started a StaySpace safety check-in. Track status here:')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3 py-2 text-xs font-semibold text-sky-800 hover:bg-sky-100"
                >
                  <MessageCircle className="h-3.5 w-3.5" /> Telegram
                </a>
                <a
                  href={`sms:${primaryContact?.phone ?? ''}?body=${encodeURIComponent(`StaySpace safety check-in: ${shareUrl}`)}`}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <MessageSquare className="h-3.5 w-3.5" /> SMS
                </a>
              </div>
              <p className="text-[11px] text-slate-500">
                WhatsApp, Telegram, and SMS links open your device app directly when you tap them; automated messaging bots are not used.
              </p>
            </div>
          )}
        </CardBody>
      </Card>

      {/* Trusted Emergency Contacts (Max 3) */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="h-5 w-5 text-teal-600" />
              <h2 className="text-base font-bold text-slate-800">Trusted Emergency Contacts ({contacts.length}/3)</h2>
            </div>
          </div>
        </CardHeader>
        <CardBody className="space-y-4">
          {legacyContact && contacts.length === 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 flex items-center justify-between gap-3">
              <span>
                Existing profile emergency contact found: <strong>{legacyContact.fullName}</strong> ({legacyContact.phone}).
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setCName(legacyContact.fullName);
                  setCPhone(legacyContact.phone);
                  setCPrimary(true);
                }}
              >
                Import to Trusted List
              </Button>
            </div>
          )}

          {contacts.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {contacts.map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-200 p-3.5 bg-white space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-slate-800 truncate">{c.fullName}</span>
                    {c.isPrimary && (
                      <Badge variant="teal">
                        <Star className="h-2.5 w-2.5 mr-0.5 inline" /> Primary
                      </Badge>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{c.relationship}</p>
                  <p className="text-xs font-mono text-slate-700">{c.phone}</p>
                  {c.email && <p className="text-xs text-slate-500 truncate">{c.email}</p>}
                  <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingContactId(c.id);
                        setCName(c.fullName);
                        setCRel(c.relationship);
                        setCPhone(c.phone);
                        setCEmail(c.email ?? '');
                        setCPrimary(c.isPrimary);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-teal-700"
                      title="Edit Contact"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteContact(c.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Delete Contact"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {(contacts.length < 3 || editingContactId) && (
            <form onSubmit={handleSaveContact} className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
              <p className="text-xs font-bold text-slate-700">
                {editingContactId ? 'Edit Trusted Contact' : 'Add Trusted Emergency Contact'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <Input label="Full Name" value={cName} onChange={(e) => setCName(e.target.value)} required />
                <Input label="Relationship" value={cRel} onChange={(e) => setCRel(e.target.value)} placeholder="Mother / Sister / Friend" required />
                <Input label="Phone Number" value={cPhone} onChange={(e) => setCPhone(e.target.value)} placeholder="017XXXXXXXX" required />
                <Input label="Email (Optional)" type="email" value={cEmail} onChange={(e) => setCEmail(e.target.value)} placeholder="contact@example.com" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={cPrimary}
                    onChange={(e) => setCPrimary(e.target.checked)}
                    className="rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  Set as primary emergency contact
                </label>
                <div className="flex gap-2">
                  {editingContactId && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setEditingContactId(null);
                        setCName('');
                        setCPhone('');
                        setCEmail('');
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                  <Button type="submit" size="sm" disabled={savingContact}>
                    <Plus className="h-3.5 w-3.5" /> {editingContactId ? 'Update Contact' : 'Add Contact'}
                  </Button>
                </div>
              </div>
            </form>
          )}
        </CardBody>
      </Card>

      {/* Safety Check-In History */}
      <Card>
        <CardHeader>
          <h2 className="text-base font-bold text-slate-800">Safety Check-In &amp; Alert History</h2>
        </CardHeader>
        <CardBody>
          {checkIns.length === 0 ? (
            <p className="text-xs text-slate-500 text-center py-6">
              No safety check-ins recorded yet. Start a timer before any property visit.
            </p>
          ) : (
            <div className="space-y-3">
              {checkIns.map((c) => (
                <div key={c.id} className="rounded-xl border border-slate-200 p-3.5 bg-white space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-sm text-slate-800">{c.visitTitle}</span>
                      {statusBadge(c.status)}
                    </div>
                    <span className="text-xs text-slate-400">
                      {new Date(c.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-3 text-xs text-slate-500">
                    <span>Duration: {c.durationMinutes}m</span>
                    <span>Expected: {new Date(c.expectedCheckInAt).toLocaleString()}</span>
                    {c.locationConsentGranted && c.lastKnownLatitude != null && (
                      <span className="inline-flex items-center gap-1 text-teal-700">
                        <MapPin className="h-3 w-3" /> Location attached with consent
                      </span>
                    )}
                  </div>
                  {c.notificationDeliveries.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {c.notificationDeliveries.map((d, i) => (
                        <span
                          key={i}
                          className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600"
                          title={d.detail}
                        >
                          {d.channel}: {d.status}
                        </span>
                      ))}
                    </div>
                  )}
                  {c.resolutionNote && (
                    <p className="text-xs text-emerald-700 bg-emerald-50 rounded-lg px-3 py-1.5">
                      <AlertTriangle className="h-3 w-3 inline mr-1" /> Resolution: {c.resolutionNote}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </CardBody>
      </Card>
    </div>
  );
};
