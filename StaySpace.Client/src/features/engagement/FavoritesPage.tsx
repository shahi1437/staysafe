import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, MapPin, BedDouble, Trash2, BellRing, Plus, Loader2, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ListingPhoto } from '../../components/ui/ListingPhoto';
import apiClient from '../../lib/apiClient';
import { formatDateTime, isOfflineError } from '../../lib/apiHelpers';
import { readOfflineCopy, saveOfflineCopy } from '../../lib/offlineListings';
import { useI18nStore } from '../../store/i18nStore';
import { useAuthStore } from '../../store/authStore';
import type { PropertySearchResult, SavedSearchItem } from '../../types/property.types';

export const FavoritesPage: React.FC = () => {
  const { isAuthenticated, user } = useAuthStore();
  const isOwner = user?.role === 'Owner';
  const navigate = useNavigate();
  const [loading, setLoading] = React.useState(true);
  const [favorites, setFavorites] = React.useState<PropertySearchResult[]>([]);
  const [savedSearches, setSavedSearches] = React.useState<SavedSearchItem[]>([]);
  const [newAlert, setNewAlert] = React.useState({ label: '', city: 'Dhaka', area: '', maxRent: '' });
  const [savingAlert, setSavingAlert] = React.useState(false);
  const [offlineSince, setOfflineSince] = React.useState<string | null>(null);
  const isBn = useI18nStore((s) => s.lang) === 'bn';

  const fetchAll = React.useCallback(async () => {
    if (!isAuthenticated || isOwner) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [favRes, ssRes] = await Promise.allSettled([
        apiClient.get('/client/engagement/favorites'),
        apiClient.get('/client/engagement/saved-searches'),
      ]);

      if (favRes.status === 'fulfilled') {
        const list: PropertySearchResult[] = favRes.value.data?.data ?? favRes.value.data ?? [];
        setFavorites(list);
        setOfflineSince(null);
        if (user) void saveOfflineCopy(user.id, list);
      } else if (isOfflineError(favRes.reason)) {
        const copy = readOfflineCopy(user?.id);
        if (copy) {
          setFavorites(copy.listings);
          setOfflineSince(copy.savedAt);
          return;
        }
      }
      if (ssRes.status === 'fulfilled') {
        setSavedSearches(ssRes.value.data?.data ?? ssRes.value.data ?? []);
      }

      if (favRes.status === 'rejected' && ssRes.status === 'rejected') {
        toast.error('Failed to load favorites and saved searches.');
      } else if (favRes.status === 'rejected') {
        toast.error('Could not load saved favorites right now.');
      } else if (ssRes.status === 'rejected') {
        toast.error('Could not load saved search alerts right now.');
      }
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, isOwner, user?.id]);

  React.useEffect(() => {
    fetchAll();
    window.addEventListener('online', fetchAll);
    return () => window.removeEventListener('online', fetchAll);
  }, [fetchAll]);

  const handleRemoveFav = async (propertyId: string) => {
    try {
      await apiClient.post(`/client/engagement/favorites/${propertyId}/toggle`);
      setFavorites((prev) => prev.filter((p) => p.id !== propertyId));
      toast.success('Removed from Favorites.');
    } catch {
      toast.error('Failed to update Favorites.');
    }
  };

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingAlert(true);
      await apiClient.post('/client/engagement/saved-searches', {
        label: newAlert.label || `${newAlert.area || newAlert.city} Housing Alert`,
        city: newAlert.city || undefined,
        area: newAlert.area || undefined,
        maxRent: newAlert.maxRent ? Number(newAlert.maxRent) : undefined,
        radiusKm: 15,
      });
      toast.success('Saved search & triggered nearby alert scan!');
      setNewAlert({ label: '', city: 'Dhaka', area: '', maxRent: '' });
      await fetchAll();
    } catch {
      toast.error('Could not save search alert.');
    } finally {
      setSavingAlert(false);
    }
  };

  const handleDeleteSavedSearch = async (id: string) => {
    try {
      await apiClient.delete(`/client/engagement/saved-searches/${id}`);
      setSavedSearches((prev) => prev.filter((s) => s.id !== id));
      toast.success('Search alert removed.');
    } catch {
      toast.error('Failed to delete saved search.');
    }
  };

  if (!isAuthenticated) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <Heart className="h-12 w-12 text-rose-400 mx-auto" />
        <h1 className="text-2xl font-bold text-slate-800">Saved Favorites &amp; Alerts</h1>
        <p className="text-sm text-slate-500">Sign in to bookmark properties and receive nearby listing notifications.</p>
        <Link to="/login?redirect=/favorites">
          <Button>Sign In to Continue</Button>
        </Link>
      </div>
    );
  }

  if (isOwner) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <Heart className="h-12 w-12 text-teal-500 mx-auto" />
        <h1 className="text-2xl font-bold text-slate-800">Favorites &amp; Alerts (Seeker / Tenant Feature)</h1>
        <p className="text-sm text-slate-500">
          You are currently signed in as a Property Owner. Manage your listings, advertisements, and bookings in the Owner Portal.
        </p>
        <div className="flex justify-center gap-3">
          <Link to="/portal/owner">
            <Button>Go to Owner Portal</Button>
          </Link>
          <Link to="/search">
            <Button variant="outline">Browse Public Listings</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-8 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">My Favorites &amp; Saved Search Alerts</h1>
          <p className="text-sm text-slate-500 mt-1">
            Shortlisted properties and automated nearby rental alerts (SRS FR-3, FR-4).
          </p>
        </div>
        <Link to="/search">
          <Button variant="outline">Explore Properties</Button>
        </Link>
      </div>

      {offlineSince && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900">
          {isBn
            ? `ইন্টারনেট নেই। ${formatDateTime(offlineSince, true)}-এ সেভ করা তালিকা দেখানো হচ্ছে।`
            : `You are offline. Showing the list saved on ${formatDateTime(offlineSince, false)}.`}
        </p>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
        </div>
      ) : (
        <>
          {/* Favorites Grid */}
          <section className="space-y-4">
            <h2 className="text-lg font-bold text-slate-800">Bookmarked Properties ({favorites.length})</h2>
            {favorites.length === 0 ? (
              <Card>
                <CardBody className="py-12 text-center text-sm text-slate-500">
                  You haven&apos;t saved any properties yet. Click the heart icon on any listing in Search!
                </CardBody>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {favorites.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition-all"
                  >
                    <div
                      onClick={() => navigate(`/property/${p.id}`)}
                      className="relative h-44 bg-slate-100 cursor-pointer"
                    >
                      <ListingPhoto src={p.coverImageUrl} alt={p.title} className="h-full w-full object-cover" />
                      <div className="absolute top-3 left-3 flex gap-1.5">
                        {p.isBoosted && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 px-2 py-0.5 text-[11px] font-bold text-white">
                            <Sparkles className="h-3 w-3" /> Boosted
                          </span>
                        )}
                        <Badge variant="teal">{p.propertyType}</Badge>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleRemoveFav(p.id);
                        }}
                        className="absolute top-3 right-3 h-8 w-8 rounded-full bg-white/90 flex items-center justify-center shadow hover:bg-rose-50"
                        title="Remove from Favorites"
                      >
                        <Heart className="h-4 w-4 fill-rose-500 text-rose-500" />
                      </button>
                    </div>
                    <div className="p-4 space-y-2">
                      <h3
                        onClick={() => navigate(`/property/${p.id}`)}
                        className="font-bold text-slate-800 truncate cursor-pointer hover:text-teal-700"
                      >
                        {p.title}
                      </h3>
                      <p className="text-xs text-slate-500 flex items-center gap-1">
                        <MapPin className="h-3 w-3" /> {p.area}, {p.city}
                      </p>
                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <span className="font-bold text-teal-700">৳{p.baseRent.toLocaleString()}/mo</span>
                        <span className="text-xs text-slate-500 flex items-center gap-1">
                          <BedDouble className="h-3.5 w-3.5" /> {p.availableSeatCount} left
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Saved Searches & Nearby Alerts */}
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <Card className="lg:col-span-2">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <BellRing className="h-5 w-5 text-teal-600" />
                  <h2 className="text-base font-bold text-slate-800">Active Search Alerts ({savedSearches.length})</h2>
                </div>
              </CardHeader>
              <CardBody>
                {savedSearches.length === 0 ? (
                  <p className="text-xs text-slate-500 py-6 text-center">
                    No saved search alerts yet. Add one on the right or click &ldquo;Save Alert&rdquo; in Search.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {savedSearches.map((s) => (
                      <div
                        key={s.id}
                        className="flex items-center justify-between gap-4 rounded-xl border border-slate-100 bg-slate-50 p-3.5 text-sm"
                      >
                        <div>
                          <p className="font-semibold text-slate-800">{s.label}</p>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {s.city || 'Any City'}
                            {s.area ? ` • ${s.area}` : ''}
                            {s.maxRent ? ` • Max ৳${s.maxRent.toLocaleString()}` : ''}
                            {` • Radius ${s.radiusKm} km`}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDeleteSavedSearch(s.id)}
                          className="p-2 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete Alert"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </CardBody>
            </Card>

            <Card>
              <CardHeader>
                <h2 className="text-base font-bold text-slate-800">Add Property Alert</h2>
              </CardHeader>
              <CardBody>
                <form onSubmit={handleCreateAlert} className="space-y-3">
                  <Input
                    label="Alert Name"
                    placeholder="e.g. Mirpur Hostel <= 7000"
                    value={newAlert.label}
                    onChange={(e) => setNewAlert({ ...newAlert, label: e.target.value })}
                  />
                  <Input
                    label="City"
                    placeholder="Dhaka, Savar, Rajshahi..."
                    value={newAlert.city}
                    onChange={(e) => setNewAlert({ ...newAlert, city: e.target.value })}
                  />
                  <Input
                    label="Area (Optional)"
                    placeholder="Dhanmondi, Bashundhara..."
                    value={newAlert.area}
                    onChange={(e) => setNewAlert({ ...newAlert, area: e.target.value })}
                  />
                  <Input
                    label="Max Monthly Rent (BDT)"
                    type="number"
                    placeholder="e.g. 8000"
                    value={newAlert.maxRent}
                    onChange={(e) => setNewAlert({ ...newAlert, maxRent: e.target.value })}
                  />
                  <Button type="submit" className="w-full" disabled={savingAlert}>
                    <Plus className="h-4 w-4" />
                    {savingAlert ? 'Saving...' : 'Create Alert'}
                  </Button>
                </form>
              </CardBody>
            </Card>
          </section>
        </>
      )}
    </div>
  );
};
