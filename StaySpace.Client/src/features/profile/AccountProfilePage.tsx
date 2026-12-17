import React from 'react';
import { useTr } from '../../lib/tr';
import { Link } from 'react-router-dom';
import { User, Save, Upload, Loader2, Shield, Heart, Bell } from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import apiClient, { resolveMediaUrl } from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { PrivacySection } from './PrivacySection';

export const AccountProfilePage: React.FC = () => {
  const tr = useTr();
  const { user, isAuthenticated, setAuth } = useAuthStore();
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [uploadingAvatar, setUploadingAvatar] = React.useState(false);

  const [fullName, setFullName] = React.useState(user?.fullName ?? '');
  const [phone, setPhone] = React.useState(user?.phone ?? '');
  const [avatarUrl, setAvatarUrl] = React.useState(user?.avatarUrl ?? '');
  const fileRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    apiClient
      .get('/client/engagement/profile')
      .then((res) => {
        const payload = res.data?.data ?? res.data;
        if (payload?.user) {
          setFullName(payload.user.fullName || '');
          setPhone(payload.user.phone || '');
          setAvatarUrl(payload.user.avatarUrl || '');
          if (
            payload.token &&
            user &&
            (payload.user.role !== user.role ||
              payload.user.fullName !== user.fullName ||
              payload.user.phone !== user.phone ||
              payload.user.avatarUrl !== user.avatarUrl)
          ) {
            setAuth(payload.user, payload.token);
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isAuthenticated]);

  const handleAvatarUpload = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const f = files[0];
    if (f.size > 3 * 1024 * 1024) {
      toast.error(tr("Profile photo must be <= 3 MB."));
      return;
    }
    try {
      setUploadingAvatar(true);
      const fd = new FormData();
      fd.append('file', f);
      const res = await apiClient.post('/client/properties/upload-image', fd);
      const url = res.data?.data?.url ?? res.data?.url;
      if (url) {
        setAvatarUrl(url);
        toast.success(tr("Avatar uploaded — click Save Changes to apply."));
      }
    } catch {
      toast.error(tr("Avatar upload failed."));
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      const res = await apiClient.put('/client/engagement/profile', {
        fullName,
        phone,
        avatarUrl,
      });
      const payload = res.data?.data ?? res.data;
      if (payload?.user && payload?.token) {
        setAuth(payload.user, payload.token);
      }
      toast.success(tr("Account profile updated!"));
    } catch {
      toast.error(tr("Failed to update profile."));
    } finally {
      setSaving(false);
    }
  };

  if (!isAuthenticated || !user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center space-y-4">
        <User className="h-12 w-12 text-teal-600 mx-auto" />
        <h1 className="text-2xl font-bold text-slate-800">{tr("My Account Profile")}</h1>
        <p className="text-sm text-slate-500">{tr("Please sign in to view or edit your StaySpace profile.")}</p>
        <Link to="/login?redirect=/profile">
          <Button>{tr("Sign In")}</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{tr("My Account Settings")}</h1>
        <p className="text-sm text-slate-500 mt-1">
          {tr("View and update your profile information across all StaySpace portals.")}
        </p>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Card className="md:col-span-2">
            <CardHeader>
              <h2 className="text-base font-bold text-slate-800">{tr("Personal Details")}</h2>
            </CardHeader>
            <CardBody>
              <form onSubmit={handleSave} className="space-y-4">
                <div className="flex items-center gap-4">
                  <div className="h-16 w-16 rounded-full bg-teal-100 overflow-hidden flex items-center justify-center text-teal-700 font-bold text-xl border border-teal-200 shrink-0">
                    {avatarUrl ? (
                      <img src={resolveMediaUrl(avatarUrl)} alt={fullName} className="h-full w-full object-cover" />
                    ) : (
                      fullName?.[0] ?? 'U'
                    )}
                  </div>
                  <div className="space-y-1">
                    <input
                      ref={fileRef}
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => handleAvatarUpload(e.target.files)}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={uploadingAvatar}
                      onClick={() => fileRef.current?.click()}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      {uploadingAvatar ? tr("Uploading...") : tr("Upload Avatar (<= 3 MB)")}
                    </Button>
                    <p className="text-[11px] text-slate-400">{tr("JPG, PNG, or WEBP up to 3 MB")}</p>
                  </div>
                </div>

                <Input
                  label={tr("Full Name")}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input label={tr("Email Address")} value={user.email} disabled />
                  <Input
                    label={tr("Mobile Number")}
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>

                <div className="flex justify-end pt-2">
                  <Button type="submit" disabled={saving}>
                    <Save className="h-4 w-4" />
                    {saving ? tr("Saving...") : tr("Save Changes")}
                  </Button>
                </div>
              </form>
            </CardBody>
          </Card>

          <Card className="h-fit">
            <CardHeader>
              <h2 className="text-base font-bold text-slate-800">{tr("Role & Quick Links")}</h2>
            </CardHeader>
            <CardBody className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3">
                <span className="text-slate-500">{tr("Account Role")}</span>
                <Badge variant="teal">{user.role}</Badge>
              </div>
              <Link
                to={
                  user.role === 'Owner'
                    ? '/portal/owner'
                    : user.role === 'Seeker'
                    ? '/portal/tenant/bookings'
                    : '/portal/tenant'
                }
                className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 font-semibold text-slate-700 hover:border-teal-300 hover:text-teal-700"
              >
                <Shield className="h-4 w-4 text-teal-600" /> {' '}{tr("Open My Role Portal")}
              </Link>
              {(user.role === 'Tenant' || user.role === 'Seeker') && (
                <>
                  <Link
                    to="/portal/tenant/profile"
                    className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 font-semibold text-slate-700 hover:border-teal-300 hover:text-teal-700"
                  >
                    <User className="h-4 w-4 text-teal-600" /> {' '}{tr("NID & Compliance Docs")}
                  </Link>
                  <Link
                    to="/favorites"
                    className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 font-semibold text-slate-700 hover:border-teal-300 hover:text-teal-700"
                  >
                    <Heart className="h-4 w-4 text-rose-500" /> {' '}{tr("Saved Favorites")}
                  </Link>
                </>
              )}
              <Link
                to="/notifications"
                className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 font-semibold text-slate-700 hover:border-teal-300 hover:text-teal-700"
              >
                <Bell className="h-4 w-4 text-amber-500" /> {' '}{tr("Notification Center")}
              </Link>
            </CardBody>
          </Card>

          <div className="md:col-span-2">
            <PrivacySection />
          </div>
        </div>
      )}
    </div>
  );
};
