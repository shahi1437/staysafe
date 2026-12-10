import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { MapPin, ShieldCheck, Building2, ArrowRight, Code2 } from 'lucide-react';
import apiClient, { resolveMediaUrl } from '../../lib/apiClient';
import { Card, CardBody } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { StatusState } from '../../components/ui/StatusState';

interface AreaListing {
  id: string;
  title: string;
  area: string;
  city: string;
  propertyType: string;
  genderTarget: string;
  baseRent: number;
  isVerified: boolean;
  coverImageUrl?: string;
}

interface AreaSeoData {
  areaSlug: string;
  areaName: string;
  cityName: string;
  listingCount: number;
  medianRentBdt?: number | null;
  minRentBdt?: number | null;
  maxRentBdt?: number | null;
  seoTitle: string;
  seoDescription: string;
  canonicalUrl: string;
  isThinContent: boolean;
  listings: AreaListing[];
}

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1560448204-e02f11c3d0e2?w=600&q=60';

function upsertMeta(name: string, content: string, isProperty = false) {
  const attr = isProperty ? 'property' : 'name';
  let tag = document.querySelector<HTMLMetaElement>(`meta[${attr}="${name}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attr, name);
    document.head.appendChild(tag);
  }
  tag.content = content;
}

export const AreaLandingPage: React.FC = () => {
  const { areaSlug = '' } = useParams<{ areaSlug: string }>();
  const [data, setData] = useState<AreaSeoData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    apiClient
      .get(`/public/seo/area/${encodeURIComponent(areaSlug)}`)
      .then((res) => {
        if (!active) return;
        const payload: AreaSeoData = res.data?.data ?? res.data;
        setData(payload);

        // Apply SEO metadata cleanly to document head
        document.title = payload.seoTitle;
        upsertMeta('description', payload.seoDescription);
        upsertMeta('robots', !payload.isThinContent ? 'index,follow' : 'noindex,follow');
        upsertMeta('og:title', payload.seoTitle, true);
        upsertMeta('og:description', payload.seoDescription, true);
        upsertMeta('og:url', payload.canonicalUrl, true);

        let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
        if (!canonical) {
          canonical = document.createElement('link');
          canonical.rel = 'canonical';
          document.head.appendChild(canonical);
        }
        canonical.href = payload.canonicalUrl;
      })
      .catch(() => {
        if (active) setError('Could not load rental listings for this area.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [areaSlug]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-12">
        <StatusState variant="loading" message="Loading area rental market & verified listings..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12">
        <StatusState variant="error" title="Area Not Available" message={error || 'Unable to load area data.'} />
      </div>
    );
  }

  const embedBase = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1').replace(/\/+$/, '');
  const embedSnippet = `<script src="${embedBase}/public/widget/embed.js" data-area="${data.areaName}" data-limit="4" data-theme="light"></script>`;

  return (
    <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 to-teal-950 p-8 text-white">
        <div className="flex flex-wrap items-center gap-2 text-xs text-teal-300 font-semibold mb-2">
          <MapPin className="h-4 w-4" />
          <span>{data.cityName}, Bangladesh</span>
          <span>·</span>
          <span>{data.listingCount} Active Approved Listings</span>
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight">
          Verified Rentals &amp; Hostels in {data.areaName}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-300">{data.seoDescription}</p>

        {data.listingCount > 0 && data.medianRentBdt != null && (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl bg-white/10 backdrop-blur p-4">
              <p className="text-xs text-teal-200">Median Monthly Rent</p>
              <p className="text-xl font-bold mt-0.5">BDT {data.medianRentBdt.toLocaleString()}</p>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur p-4">
              <p className="text-xs text-teal-200">Rent Range</p>
              <p className="text-xl font-bold mt-0.5">
                BDT {data.minRentBdt?.toLocaleString()} – {data.maxRentBdt?.toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur p-4">
              <p className="text-xs text-teal-200">Data Source</p>
              <p className="text-sm font-semibold mt-1">100% Live StaySpace Approved Listings</p>
            </div>
          </div>
        )}
      </div>

      {data.listings.length === 0 ? (
        <StatusState
          variant="empty"
          title={`No active approved listings in ${data.areaName} right now`}
          message="This page is marked noindex until verified listings become available so search engines never index thin pages."
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {data.listings.map((item) => (
            <Link key={item.id} to={`/property/${item.id}`} className="group block">
              <Card className="overflow-hidden h-full hover:shadow-md transition-shadow">
                <div className="h-44 overflow-hidden bg-slate-100">
                  <img
                    src={resolveMediaUrl(item.coverImageUrl) || FALLBACK_IMG}
                    alt={item.title}
                    loading="lazy"
                    className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-300"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = FALLBACK_IMG;
                    }}
                  />
                </div>
                <CardBody className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="teal">{item.propertyType}</Badge>
                    <Badge variant="neutral">{item.genderTarget}</Badge>
                    {item.isVerified && (
                      <Badge variant="success">
                        <ShieldCheck className="h-3 w-3 mr-0.5" /> Verified
                      </Badge>
                    )}
                  </div>
                  <h2 className="text-base font-bold text-slate-900 line-clamp-1 group-hover:text-teal-700">
                    {item.title}
                  </h2>
                  <p className="text-xs text-slate-500 flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5 text-teal-600" />
                    {item.area}, {item.city}
                  </p>
                  <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                    <span className="text-base font-extrabold text-teal-700">
                      BDT {item.baseRent.toLocaleString()}
                      <span className="text-xs font-normal text-slate-400">/mo</span>
                    </span>
                    <span className="text-xs font-semibold text-teal-600 inline-flex items-center gap-1">
                      View Details <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </CardBody>
              </Card>
            </Link>
          ))}
        </div>
      )}

      {/* Embeddable Widget Snippet */}
      <Card>
        <CardBody className="space-y-2">
          <p className="text-sm font-bold text-slate-800 flex items-center gap-2">
            <Code2 className="h-4 w-4 text-teal-600" />
            Embed Live {data.areaName} Listings on Your Website or University Portal
          </p>
          <p className="text-xs text-slate-500">
            Read-only, rate-limited public StaySpace widget showing sanitized verified listings with attribution.
          </p>
          <pre className="overflow-x-auto rounded-xl bg-slate-900 p-3 text-xs text-teal-300">
            <code>{embedSnippet}</code>
          </pre>
        </CardBody>
      </Card>
    </div>
  );
};

export default AreaLandingPage;
