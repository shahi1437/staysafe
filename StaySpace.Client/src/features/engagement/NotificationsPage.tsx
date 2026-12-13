import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bell, CheckCheck, Sparkles, Settings, Loader2, ExternalLink } from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { PushToggle } from './PushToggle';
import type { NotificationItem, NotificationPreference } from '../../types/property.types';

export const NotificationsPage: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const [loading, setLoading] = React.useState(true);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [prefs, setPrefs] = React.useState<NotificationPreference>({
    nearbyAlertsEnabled: true,
    bookingAlertsEnabled: true,
    paymentAlertsEnabled: true,
    emailDigestEnabled: false,
  });
  const [scanning, setScanning] = React.useState(false);

  const loadAll = React.useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [notifRes, prefRes] = await Promise.all([
        apiClient.get('/client/engagement/notifications'),
        apiClient.get('/client/engagement/notification-preferences'),
      ]);
      setNotifications(notifRes.data?.data ?? notifRes.data ?? []);
      if (prefRes.data?.data) setPrefs(prefRes.data.data);
    } catch {
      toast.error('Failed to load notifications.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  React.useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleMarkRead = async (n: NotificationItem) => {
    try {
      if (!n.isRead) {
        await apiClient.post(`/client/engagement/notifications/${n.id}/read`);
        setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)));
      }
      if (n.targetUrl) navigate(n.targetUrl);
    } catch { }
  };

  const handleMarkAllRead = async () => {
    try {
      await apiClient.post('/client/engagement/notifications/read-all');
      setNotifications((prev) => prev.map((x) => ({ ...x, isRead: true })));
      toast.success('All notifications marked read.');
    } catch {
      toast.error('Could not mark notifications read.');
    }
  };

  const handleCheckNearby = async () => {
    try {
      setScanning(true);
      const res = await apiClient.post('/client/engagement/notifications/check-nearby');
      const count = res.data?.data ?? 0;
      toast.success(count > 0 ? `Found ${count} new nearby property alert(s)!` : 'All saved alerts are up to date.');
      await loadAll();
    } catch {
      toast.error('Could not check nearby matches.');
    } finally {
      setScanning(false);
    }
  };

  const togglePref = async (key: keyof NotificationPreference) => {
    const updated = { ...prefs, [key]: !prefs[key] };
    setPrefs(updated);
    try {
      await apiClient.put('/client/engagement/notification-preferences', updated);
      toast.success('Preferences saved.');
    } catch {
      toast.error('Failed to update preference.');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <Bell className="h-12 w-12 text-teal-500 mx-auto" />
        <h1 className="text-2xl font-bold text-slate-800">Notification Center</h1>
        <p className="text-sm text-slate-500">Sign in to view nearby alerts, booking status changes, and payment receipts.</p>
        <Link to="/login?redirect=/notifications">
          <Button>Sign In</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Notification Center &amp; Alert Preferences</h1>
          <p className="text-sm text-slate-500 mt-1">
            Real-time nearby property alerts, booking approvals, and payment confirmations (SRS FR-4).
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleCheckNearby} disabled={scanning}>
            <Sparkles className="h-4 w-4 text-teal-600" />
            {scanning ? 'Scanning...' : 'Scan Nearby Matches'}
          </Button>
          <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </Button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-3">
            {notifications.length === 0 ? (
              <Card>
                <CardBody className="py-12 text-center text-sm text-slate-500">
                  You have no notifications yet.
                </CardBody>
              </Card>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => handleMarkRead(n)}
                  className={`cursor-pointer rounded-2xl border p-4 transition-all ${
                    n.isRead
                      ? 'border-slate-200 bg-white hover:border-teal-200'
                      : 'border-teal-300 bg-teal-50/70 hover:bg-teal-50 shadow-xs'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <Badge variant={n.category === 'NearbyAlert' ? 'teal' : 'neutral'}>
                          {n.category}
                        </Badge>
                        {!n.isRead && <span className="h-2 w-2 rounded-full bg-teal-600" />}
                        <h3 className="font-bold text-slate-800 text-sm">{n.title}</h3>
                      </div>
                      <p className="text-xs text-slate-600">{n.message}</p>
                      <p className="text-[11px] text-slate-400">{new Date(n.createdAt).toLocaleString()}</p>
                    </div>
                    {n.targetUrl && <ExternalLink className="h-4 w-4 text-slate-400 shrink-0 mt-1" />}
                  </div>
                </div>
              ))
            )}
          </div>

          <Card className="h-fit">
            <CardHeader>
              <div className="flex items-center gap-2">
                <Settings className="h-4 w-4 text-teal-600" />
                <h2 className="text-base font-bold text-slate-800">Alert Preferences</h2>
              </div>
            </CardHeader>
            <CardBody className="space-y-3">
              <PushToggle />
              {[
                { key: 'nearbyAlertsEnabled' as const, label: 'Nearby Property Alerts', desc: 'Alert when new listings match your saved searches' },
                { key: 'bookingAlertsEnabled' as const, label: 'Booking & Agreement Updates', desc: 'Approval, check-in, and deposit reminders' },
                { key: 'paymentAlertsEnabled' as const, label: 'Rent & Payment Receipts', desc: 'Confirmation for digital payments and rent receipts' },
                { key: 'emailDigestEnabled' as const, label: 'Weekly Email Summary', desc: 'Weekly shortlist and rent balance recap' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-100 p-3 cursor-pointer hover:bg-slate-50"
                >
                  <div>
                    <p className="text-xs font-bold text-slate-800">{item.label}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">{item.desc}</p>
                  </div>
                  <input
                    type="checkbox"
                    checked={prefs[item.key]}
                    onChange={() => togglePref(item.key)}
                    className="h-4 w-4 mt-0.5 accent-teal-600"
                  />
                </label>
              ))}
            </CardBody>
          </Card>
        </div>
      )}
    </div>
  );
};
