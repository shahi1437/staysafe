import React from 'react';
import {
  ShieldCheck,
  Search,
  History,
  AlertTriangle,
  Phone,
  MapPin,
  Building2,
  UserCheck,
  FileBadge2,
  Loader2,
  Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import apiClient, { resolveMediaUrl } from '../../lib/apiClient';

interface PoliceProfile {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  badgeNumber: string;
  rank: string;
  thanaName: string;
  district: string;
  verificationStatus: string;
  queryCount: number;
}

interface PoliceMatch {
  sourceType: string;
  tenantFullName: string;
  tenantPhone: string;
  tenantEmail?: string;
  nidNumber: string;
  permanentAddress: string;
  emergencyContactPhone?: string;
  verificationStatus: string;
  documents: { id: string; documentType: string; fileUrl: string; verificationStatus: string }[];
  propertyTitle?: string;
  houseHoldingNumber?: string;
  propertyAddress?: string;
  roomNumber?: string;
  seatLabel?: string;
  tenancyStatus: string;
  moveInDate?: string;
  moveOutDate?: string;
  landlordName?: string;
  landlordPhone?: string;
  landlordEmail?: string;
  landlordNid?: string;
}

interface PoliceAccessLog {
  id: string;
  queryType: string;
  searchQuery: string;
  caseReferenceNumber: string;
  reason: string;
  matchedCount: number;
  accessedAt: string;
}

export const PolicePortalPage: React.FC = () => {
  const [tab, setTab] = React.useState<'search' | 'logs' | 'badge'>('search');
  const [loading, setLoading] = React.useState(true);
  const [searching, setSearching] = React.useState(false);

  const [profile, setProfile] = React.useState<PoliceProfile | null>(null);
  const [logs, setLogs] = React.useState<PoliceAccessLog[]>([]);
  const [results, setResults] = React.useState<{
    caseReferenceNumber: string;
    loggedAt: string;
    totalMatches: number;
    matches: PoliceMatch[];
  } | null>(null);

  const [queryForm, setQueryForm] = React.useState({
    queryType: 'All',
    searchQuery: '',
    caseReferenceNumber: `GD-${new Date().getFullYear()}-4419`,
    reason: 'Routine tenant NID & Thana verification audit',
  });

  const [badgeForm, setBadgeForm] = React.useState({
    badgeNumber: '',
    rank: '',
    thanaName: '',
    district: 'Dhaka',
  });
  const [savingBadge, setSavingBadge] = React.useState(false);

  const loadInitial = React.useCallback(async () => {
    try {
      setLoading(true);
      const [profRes, logRes] = await Promise.all([
        apiClient.get('/police/profile'),
        apiClient.get('/police/logs'),
      ]);
      const p: PoliceProfile = profRes.data?.data ?? profRes.data;
      setProfile(p);
      if (p) {
        setBadgeForm({
          badgeNumber: p.badgeNumber || '',
          rank: p.rank || '',
          thanaName: p.thanaName || '',
          district: p.district || 'Dhaka',
        });
      }
      setLogs(logRes.data?.data ?? logRes.data ?? []);
    } catch {
      toast.error('Failed to load Police Officer console.');
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!queryForm.searchQuery.trim() || queryForm.searchQuery.trim().length < 2) {
      toast.error('Enter an NID number, phone number, or property/holding name.');
      return;
    }
    if (!queryForm.reason.trim() || queryForm.reason.trim().length < 5) {
      toast.error('Enter a valid verification reason (at least 5 characters) for audit logging.');
      return;
    }

    try {
      setSearching(true);
      const res = await apiClient.post('/police/search', queryForm);
      const payload = res.data?.data ?? res.data;
      setResults(payload);
      toast.success(`Query logged (${payload.totalMatches} match${payload.totalMatches === 1 ? '' : 'es'} found).`);
      const logRes = await apiClient.get('/police/logs');
      setLogs(logRes.data?.data ?? logRes.data ?? []);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Verification search failed.');
    } finally {
      setSearching(false);
    }
  };

  const handleSaveBadge = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSavingBadge(true);
      await apiClient.put('/police/profile', badgeForm);
      toast.success('Badge credentials updated.');
      await loadInitial();
    } catch {
      toast.error('Failed to update officer badge profile.');
    } finally {
      setSavingBadge(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  const isVerified = profile?.verificationStatus === 'Verified';

  return (
    <div className="space-y-6">
      {/* Officer Header Card */}
      <div className="rounded-2xl bg-slate-900 text-white p-6 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-md">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold">{profile?.fullName}</h1>
            <Badge variant={isVerified ? 'success' : 'warning'}>
              {isVerified ? 'Verified Officer' : profile?.verificationStatus || 'Pending Verification'}
            </Badge>
          </div>
          <p className="text-xs text-slate-300">
            {profile?.rank} &middot; Badge: <strong className="font-mono text-white">{profile?.badgeNumber}</strong> &middot;{' '}
            {profile?.thanaName}, {profile?.district}
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs">
          <div className="rounded-xl bg-slate-800 px-4 py-2.5 text-center border border-slate-700">
            <span className="text-slate-400 block">Audit Queries</span>
            <strong className="text-lg text-indigo-400">{logs.length}</strong>
          </div>
          <div className="text-slate-400 max-w-xs">
            All seeded NIDs are synthetic evaluation data. Every lookup generates an immutable PoliceAccessLog entry.
          </div>
        </div>
      </div>

      {!isVerified && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Admin Verification Required</p>
            <p className="text-xs mt-1">
              Your Police Officer badge must be verified by a Super Admin inside <code>/admin/police</code> before queries are permitted.
            </p>
          </div>
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'search' as const, label: 'Tenant & Landlord Lookup', icon: Search },
          { id: 'logs' as const, label: `My Audit Trail (${logs.length})`, icon: History },
          { id: 'badge' as const, label: 'Officer Badge Profile', icon: ShieldCheck },
        ].map((item) => (
          <button
            key={item.id}
            onClick={() => setTab(item.id)}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
              tab === item.id
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-white text-slate-600 border border-slate-200 hover:border-indigo-300'
            }`}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'search' && (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <h2 className="text-base font-bold text-slate-800">Logged Verification Query</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Quick test samples: <code>19992691234001122</code> (Shahi), <code>Arifuzzaman</code> (Former tenant),{' '}
                <code>Dhanmondi</code> (Property/Holding)
              </p>
            </CardHeader>
            <CardBody>
              <form onSubmit={handleSearch} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <Select
                    label="Query Scope"
                    value={queryForm.queryType}
                    options={[
                      { value: 'All', label: 'All (NID / Phone / House)' },
                      { value: 'NID', label: 'National ID (NID)' },
                      { value: 'Phone', label: 'Mobile Phone' },
                      { value: 'Property', label: 'Property / Holding / Area' },
                    ]}
                    onChange={(e) => setQueryForm({ ...queryForm, queryType: e.target.value })}
                  />
                  <div className="sm:col-span-2">
                    <Input
                      label="Search Value (NID, Phone, Name, or Holding No.)"
                      placeholder="e.g. 19992691234001122 or 01933 or Dhanmondi"
                      value={queryForm.searchQuery}
                      onChange={(e) => setQueryForm({ ...queryForm, searchQuery: e.target.value })}
                      required
                    />
                  </div>
                  <Input
                    label="Case / GD Reference No."
                    placeholder="e.g. GD-2026-4419"
                    value={queryForm.caseReferenceNumber}
                    onChange={(e) => setQueryForm({ ...queryForm, caseReferenceNumber: e.target.value })}
                    required
                  />
                </div>

                <Input
                  label="Mandatory Investigation / Verification Reason (Logged for Admin Audit)"
                  placeholder="State legal purpose / verification scope..."
                  value={queryForm.reason}
                  onChange={(e) => setQueryForm({ ...queryForm, reason: e.target.value })}
                  required
                />

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2 text-xs">
                    <span className="text-slate-400 self-center">Quick Sample:</span>
                    {['19992691234001122', 'Arifuzzaman', 'Dhanmondi'].map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => setQueryForm((prev) => ({ ...prev, searchQuery: sample }))}
                        className="rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 px-2.5 py-1 font-mono text-slate-600"
                      >
                        {sample}
                      </button>
                    ))}
                  </div>
                  <Button type="submit" disabled={searching || !isVerified} className="bg-indigo-600 hover:bg-indigo-700">
                    <Search className="h-4 w-4" />
                    {searching ? 'Executing Logged Lookup...' : 'Run Audited Verification Lookup'}
                  </Button>
                </div>
              </form>
            </CardBody>
          </Card>

          {results && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  Audit Case: <strong className="text-slate-800">{results.caseReferenceNumber}</strong> &middot; Logged at{' '}
                  {new Date(results.loggedAt).toLocaleString()}
                </span>
                <strong>{results.totalMatches} record(s) matched</strong>
              </div>

              {results.matches.length === 0 ? (
                <Card>
                  <CardBody className="py-10 text-center text-sm text-slate-500">
                    No matching tenant or property records found for this query (lookup has been logged).
                  </CardBody>
                </Card>
              ) : (
                results.matches.map((m, i) => (
                  <Card key={`${m.nidNumber}-${i}`}>
                    <CardBody className="space-y-4">
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-lg font-bold text-slate-800">{m.tenantFullName}</h3>
                            <Badge variant={m.tenancyStatus === 'Active' ? 'success' : 'neutral'}>
                              {m.tenancyStatus}
                            </Badge>
                            <Badge variant={m.verificationStatus === 'Verified' ? 'success' : 'warning'}>
                              <UserCheck className="h-3 w-3 mr-1" /> NID {m.verificationStatus}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            NID: <strong className="font-mono text-slate-800">{m.nidNumber}</strong> &middot;{' '}
                            <Phone className="inline h-3 w-3" /> {m.tenantPhone}
                            {m.emergencyContactPhone ? ` • Emergency: ${m.emergencyContactPhone}` : ''}
                          </p>
                          <p className="text-xs text-slate-600 mt-1">
                            <MapPin className="inline h-3 w-3 text-indigo-600 mr-1" />
                            Permanent Address: {m.permanentAddress}
                          </p>
                        </div>

                        {m.moveInDate && (
                          <div className="text-xs text-slate-500 sm:text-right shrink-0">
                            <p>Move In: {new Date(m.moveInDate).toLocaleDateString()}</p>
                            {m.moveOutDate && <p>Move Out: {new Date(m.moveOutDate).toLocaleDateString()}</p>}
                          </div>
                        )}
                      </div>

                      {m.propertyTitle && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl bg-slate-50 border border-slate-100 p-4 text-xs">
                          <div className="space-y-1">
                            <p className="font-bold text-slate-700 flex items-center gap-1">
                              <Building2 className="h-3.5 w-3.5 text-indigo-600" /> Rental Property Details
                            </p>
                            <p className="font-semibold text-slate-800">{m.propertyTitle}</p>
                            <p className="text-slate-600">
                              {m.houseHoldingNumber ? `Holding ${m.houseHoldingNumber}, ` : ''}
                              {m.propertyAddress}
                            </p>
                            {(m.roomNumber || m.seatLabel) && (
                              <p className="text-slate-500">
                                Unit: {m.roomNumber ? `Room ${m.roomNumber}` : ''} {m.seatLabel}
                              </p>
                            )}
                          </div>
                          <div className="space-y-1">
                            <p className="font-bold text-slate-700 flex items-center gap-1">
                              <ShieldCheck className="h-3.5 w-3.5 text-teal-600" /> Landlord / Owner Details
                            </p>
                            <p className="font-semibold text-slate-800">{m.landlordName || 'N/A'}</p>
                            <p className="text-slate-600">
                              Phone: {m.landlordPhone || 'N/A'} {m.landlordEmail ? `• ${m.landlordEmail}` : ''}
                            </p>
                            <p className="text-slate-500 font-mono">Owner NID: {m.landlordNid || 'On File'}</p>
                          </div>
                        </div>
                      )}

                      {m.documents?.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-slate-600 mb-2 flex items-center gap-1">
                            <FileBadge2 className="h-3.5 w-3.5 text-indigo-600" /> Verified Identity Documents
                          </p>
                          <div className="flex flex-wrap gap-3">
                            {m.documents.map((doc) => (
                              <a
                                key={doc.id}
                                href={resolveMediaUrl(doc.fileUrl)}
                                target="_blank"
                                rel="noreferrer"
                                className="group block w-36 rounded-lg overflow-hidden border border-slate-200 hover:border-indigo-400"
                              >
                                <img
                                  src={resolveMediaUrl(doc.fileUrl)}
                                  alt={doc.documentType}
                                  className="h-20 w-full object-cover"
                                />
                                <div className="px-2 py-1 text-[10px] font-semibold bg-white text-slate-700 flex justify-between">
                                  <span>{doc.documentType}</span>
                                  <span>{doc.verificationStatus}</span>
                                </div>
                              </a>
                            ))}
                          </div>
                        </div>
                      )}
                    </CardBody>
                  </Card>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'logs' && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-bold text-slate-800">My Immutable Verification Audit Trail</h2>
          </CardHeader>
          <CardBody>
            {logs.length === 0 ? (
              <p className="text-sm text-slate-500 py-8 text-center">No queries executed yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 text-xs uppercase text-slate-400">
                    <tr>
                      <th className="py-3 pr-4">Timestamp</th>
                      <th className="py-3 pr-4">Scope / Query</th>
                      <th className="py-3 pr-4">Case &amp; Justification</th>
                      <th className="py-3 text-right">Matches</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {logs.map((l) => (
                      <tr key={l.id}>
                        <td className="py-3 pr-4 text-xs text-slate-500 whitespace-nowrap">
                          <Clock className="inline h-3 w-3 mr-1" />
                          {new Date(l.accessedAt).toLocaleString()}
                        </td>
                        <td className="py-3 pr-4">
                          <Badge variant="info">{l.queryType}</Badge>
                          <p className="font-mono text-xs text-slate-800 mt-1">{l.searchQuery}</p>
                        </td>
                        <td className="py-3 pr-4 text-xs text-slate-600">{l.reason}</td>
                        <td className="py-3 text-right font-bold text-indigo-700">{l.matchedCount}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardBody>
        </Card>
      )}

      {tab === 'badge' && (
        <Card>
          <CardHeader>
            <h2 className="text-base font-bold text-slate-800">Officer Badge &amp; Thana Credentials</h2>
          </CardHeader>
          <CardBody>
            <form onSubmit={handleSaveBadge} className="space-y-4 max-w-xl">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Police Badge / BP Number"
                  value={badgeForm.badgeNumber}
                  onChange={(e) => setBadgeForm({ ...badgeForm, badgeNumber: e.target.value })}
                  required
                />
                <Input
                  label="Rank"
                  value={badgeForm.rank}
                  onChange={(e) => setBadgeForm({ ...badgeForm, rank: e.target.value })}
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Thana / Police Station"
                  value={badgeForm.thanaName}
                  onChange={(e) => setBadgeForm({ ...badgeForm, thanaName: e.target.value })}
                  required
                />
                <Input
                  label="District"
                  value={badgeForm.district}
                  onChange={(e) => setBadgeForm({ ...badgeForm, district: e.target.value })}
                  required
                />
              </div>
              <Button type="submit" disabled={savingBadge} className="bg-indigo-600 hover:bg-indigo-700">
                {savingBadge ? 'Updating...' : 'Update Officer Profile'}
              </Button>
            </form>
          </CardBody>
        </Card>
      )}
    </div>
  );
};
