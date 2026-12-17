import React, { useMemo, useRef, useState, useEffect } from 'react';
import { ChevronRight, ChevronDown, MapPin, Search, RotateCcw, Building2, Landmark, Trees, Compass } from 'lucide-react';
import {
  BD_DIVISIONS,
  getDistrictsForDivision,
  getUpazilasAndThanasForDistrict,
  getLocalAreasForSelection,
  resolveHierarchyCenter,
  type BDLocationSelection,
  type JurisdictionKind,
} from '../../../data/bdLocationHierarchy';
import { useI18nStore } from '../../../store/i18nStore';
import { cn } from '../../../lib/cn';

interface BDLocationCascadeProps {
  value: BDLocationSelection;
  onChange: (next: BDLocationSelection) => void;
  onApplyLocation: (meta: {
    lat: number;
    lng: number;
    zoom: number;
    cityQuery?: string;
    areaQuery?: string;
    placeQueries?: string[];
    label: string;
  }) => void;
}

type StepTab = 'division' | 'district' | 'upazila' | 'jurisdiction' | 'locality';

export const BDLocationCascade: React.FC<BDLocationCascadeProps> = ({
  value,
  onChange,
  onApplyLocation,
}) => {
  const { lang } = useI18nStore();
  const isBn = lang === 'bn';
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<StepTab>('division');
  const [term, setTerm] = useState('');
  const [wardInput, setWardInput] = useState(value.wardOrLocality ?? '');
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEsc);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEsc);
    };
  }, []);

  useEffect(() => {
    setWardInput(value.wardOrLocality ?? '');
  }, [value.wardOrLocality]);

  const districts = useMemo(() => getDistrictsForDivision(value.divisionId), [value.divisionId]);
  const upazilas = useMemo(() => getUpazilasAndThanasForDistrict(value.districtId), [value.districtId]);

  const selectedDiv = BD_DIVISIONS.find((d) => d.id === value.divisionId);
  const selectedDist = districts.find((d) => d.id === value.districtId);
  const selectedUpa = upazilas.find((u) => u.id === value.upazilaId);
  const localAreas = useMemo(
    () => getLocalAreasForSelection(selectedUpa, value.jurisdictionKind),
    [selectedUpa, value.jurisdictionKind],
  );
  const selectedArea = localAreas.find((a) => a.id === value.localAreaId);

  const jurisdictionOptions: {
    id: JurisdictionKind;
    labelEn: string;
    labelBn: string;
    icon: typeof Building2;
    available: boolean;
  }[] = [
    {
      id: 'CityCorporation',
      labelEn: selectedUpa?.cityCorpName || 'City Corporation',
      labelBn: selectedUpa?.cityCorpBn || 'সিটি কর্পোরেশন',
      icon: Building2,
      available: Boolean(selectedUpa?.isMetro),
    },
    {
      id: 'Municipality',
      labelEn: 'Municipality (Pourashava)',
      labelBn: 'পৌরসভা',
      icon: Landmark,
      available: Boolean(selectedUpa && !selectedUpa.isMetro),
    },
    {
      id: 'Union',
      labelEn: 'Union Parishad',
      labelBn: 'ইউনিয়ন পরিষদ',
      icon: Trees,
      available: Boolean(selectedUpa && !selectedUpa.isMetro),
    },
    {
      id: 'OtherLocalArea',
      labelEn: 'Other Local Areas / Bazar',
      labelBn: 'অন্যান্য স্থানীয় এলাকা',
      icon: Compass,
      available: Boolean(selectedUpa),
    },
  ];

  const applyAndSync = (next: BDLocationSelection, keepOpen = true) => {
    onChange(next);
    const resolved = resolveHierarchyCenter(next);
    onApplyLocation({
      lat: resolved.lat,
      lng: resolved.lng,
      zoom: resolved.zoom,
      cityQuery: resolved.cityQuery,
      areaQuery: resolved.areaQuery,
      placeQueries: resolved.placeQueries,
      label: isBn ? resolved.labelBn : resolved.labelEn,
    });
    if (!keepOpen) setOpen(false);
  };

  const handleReset = () => {
    const empty: BDLocationSelection = {};
    setWardInput('');
    setTerm('');
    onChange(empty);
    const resolved = resolveHierarchyCenter(empty);
    onApplyLocation({
      lat: resolved.lat,
      lng: resolved.lng,
      zoom: resolved.zoom,
      label: isBn ? resolved.labelBn : resolved.labelEn,
    });
    setStep('division');
  };

  const lower = term.trim().toLowerCase();

  return (
    <div ref={containerRef} className="relative z-30">
      {/* Compact Breadcrumb Locator Bar */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 shadow-2xs text-xs">
        <button
          type="button"
          onClick={() => {
            setOpen((p) => !p);
            if (!value.divisionId) setStep('division');
          }}
          className="inline-flex items-center gap-1.5 rounded-lg bg-teal-50 px-2.5 py-1 font-bold text-teal-700 hover:bg-teal-100 transition-colors cursor-pointer"
        >
          <MapPin className="h-3.5 w-3.5 text-teal-600" />
          <span>{isBn ? 'বাংলাদেশ (BD)' : 'Bangladesh (BD)'}</span>
          <ChevronDown className={cn('h-3.5 w-3.5 transition-transform', open && 'rotate-180')} />
        </button>

        {/* Step Pills */}
        {[
          {
            key: 'division' as const,
            active: selectedDiv ? (isBn ? selectedDiv.bnName : selectedDiv.name) : isBn ? 'বিভাগ (৮)' : 'Division (8)',
            filled: !!selectedDiv,
          },
          {
            key: 'district' as const,
            active: selectedDist ? (isBn ? selectedDist.bnName : selectedDist.name) : isBn ? 'জেলা (৬৪)' : 'District (64)',
            filled: !!selectedDist,
          },
          {
            key: 'upazila' as const,
            active: selectedUpa ? (isBn ? selectedUpa.bnName : selectedUpa.name) : isBn ? 'উপজেলা / থানা' : 'Upazila / Thana',
            filled: !!selectedUpa,
          },
          {
            key: 'jurisdiction' as const,
            active: value.jurisdictionKind
              ? isBn
                ? jurisdictionOptions.find((j) => j.id === value.jurisdictionKind)?.labelBn ?? ''
                : jurisdictionOptions.find((j) => j.id === value.jurisdictionKind)?.labelEn ?? ''
              : isBn
              ? 'সিটি/পৌরসভা/ইউনিয়ন'
              : 'City Corp / Union / Muni',
            filled: !!value.jurisdictionKind,
          },
          {
            key: 'locality' as const,
            active: selectedArea
              ? isBn
                ? selectedArea.bnName
                : selectedArea.name
              : value.wardOrLocality || (isBn ? 'ওয়ার্ড / মহল্লা' : 'Ward / Locality'),
            filled: !!(selectedArea || value.wardOrLocality),
          },
        ].map((pill) => (
          <React.Fragment key={pill.key}>
            <ChevronRight className="h-3.5 w-3.5 text-slate-300 shrink-0" />
            <button
              type="button"
              onClick={() => {
                setStep(pill.key);
                setTerm('');
                setOpen(true);
              }}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium transition-colors cursor-pointer truncate max-w-[175px]',
                pill.filled
                  ? 'bg-slate-900 text-white font-semibold'
                  : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800',
              )}
            >
              <span className="truncate">{pill.active}</span>
            </button>
          </React.Fragment>
        ))}

        {(value.divisionId || value.districtId || value.upazilaId) && (
          <button
            type="button"
            onClick={handleReset}
            className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3 w-3" />
            <span>{isBn ? 'রিসেট' : 'Reset'}</span>
          </button>
        )}
      </div>

      {/* Floating Hierarchy Cascade Dropdown */}
      {open && (
        <div className="absolute left-0 right-0 sm:right-auto sm:w-[600px] mt-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-2xl z-50">
          {/* Top Cascade Level Tabs */}
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-100 pb-3 mb-3">
            {(
              [
                { id: 'division', label: isBn ? '১. বিভাগ (৮)' : '1. Division (8)', disabled: false },
                { id: 'district', label: isBn ? '২. জেলা (৬৪)' : '2. District (64)', disabled: false },
                { id: 'upazila', label: isBn ? '৩. উপজেলা/থানা' : '3. Upazila / Thana', disabled: !value.districtId },
                { id: 'jurisdiction', label: isBn ? '৪. এলাকা ধরন' : '4. Area Type', disabled: !value.upazilaId },
                { id: 'locality', label: isBn ? '৫. ওয়ার্ড/ইউনিয়ন' : '5. Ward / Union', disabled: !value.upazilaId },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                disabled={t.disabled}
                onClick={() => {
                  setStep(t.id);
                  setTerm('');
                }}
                className={cn(
                  'rounded-lg px-2.5 py-1 text-[11px] font-bold transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                  step === t.id
                    ? 'bg-teal-600 text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
                )}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Search box for large lists */}
          {(step === 'district' || step === 'upazila' || step === 'locality') && (
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 mb-3">
              <Search className="h-3.5 w-3.5 text-slate-400 shrink-0" />
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder={isBn ? 'নাম দিয়ে খুঁজুন (বাংলা বা English)...' : 'Filter list by English or Bangla name...'}
                className="w-full bg-transparent text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none"
              />
            </div>
          )}

          {/* Step 1: 8 Divisions */}
          {step === 'division' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 max-h-64 overflow-y-auto">
              {BD_DIVISIONS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    applyAndSync({ divisionId: d.id });
                    setStep('district');
                    setTerm('');
                  }}
                  className={cn(
                    'flex flex-col items-start rounded-xl border p-2.5 text-left transition-all cursor-pointer',
                    value.divisionId === d.id
                      ? 'border-teal-600 bg-teal-50 text-teal-800'
                      : 'border-slate-200 hover:border-teal-300 hover:bg-slate-50',
                  )}
                >
                  <span className="text-xs font-bold">{isBn ? d.bnName : d.name}</span>
                  <span className="text-[10px] text-slate-400">{isBn ? d.name : d.bnName}</span>
                </button>
              ))}
            </div>
          )}

          {/* Step 2: 64 Districts */}
          {step === 'district' && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
              {districts
                .filter((d) => !lower || d.name.toLowerCase().includes(lower) || d.bnName.includes(term.trim()))
                .map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => {
                      applyAndSync({ divisionId: d.divisionId, districtId: d.id });
                      setStep('upazila');
                      setTerm('');
                    }}
                    className={cn(
                      'flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-all cursor-pointer',
                      value.districtId === d.id
                        ? 'border-teal-600 bg-teal-50 text-teal-800'
                        : 'border-slate-200 hover:border-teal-300 hover:bg-slate-50',
                    )}
                  >
                    <span className="text-xs font-bold">{isBn ? d.bnName : d.name}</span>
                    <span className="text-[10px] text-slate-400">{isBn ? d.name : d.bnName}</span>
                  </button>
                ))}
            </div>
          )}

          {/* Step 3: Upazila / Metro Thana */}
          {step === 'upazila' && (
            <div className="space-y-2">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
                {upazilas
                  .filter((u) => !lower || u.name.toLowerCase().includes(lower) || u.bnName.includes(term.trim()))
                  .map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        const defaultKind: JurisdictionKind = u.isMetro ? 'CityCorporation' : 'Union';
                        applyAndSync({
                          divisionId: value.divisionId,
                          districtId: value.districtId,
                          upazilaId: u.id,
                          jurisdictionKind: defaultKind,
                        });
                        setStep('jurisdiction');
                        setTerm('');
                      }}
                      className={cn(
                        'flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-all cursor-pointer',
                        value.upazilaId === u.id
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-200 hover:border-teal-300 hover:bg-slate-50',
                      )}
                    >
                      <div className="flex items-center gap-1.5 w-full">
                        <span className="text-xs font-bold truncate">{isBn ? u.bnName : u.name}</span>
                      </div>
                      <span className="text-[10px] text-slate-400">
                        {u.isMetro ? (isBn ? 'মেট্রো থানা' : 'Metro Thana') : isBn ? 'উপজেলা' : 'Upazila'}
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          )}

          {/* Step 4: Jurisdiction Type (Union | Municipality | City Corp | Other) */}
          {step === 'jurisdiction' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {jurisdictionOptions.map((opt) => {
                const Icon = opt.icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={!opt.available}
                    onClick={() => {
                      applyAndSync({
                        divisionId: value.divisionId,
                        districtId: value.districtId,
                        upazilaId: value.upazilaId,
                        jurisdictionKind: opt.id,
                      });
                      setStep('locality');
                      setTerm('');
                    }}
                    className={cn(
                      'flex items-center gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed',
                      value.jurisdictionKind === opt.id
                        ? 'border-teal-600 bg-teal-50 text-teal-800'
                        : 'border-slate-200 hover:border-teal-300 hover:bg-slate-50',
                    )}
                  >
                    <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-100 text-teal-700 shrink-0">
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="text-xs font-bold">{isBn ? opt.labelBn : opt.labelEn}</p>
                      <p className="text-[10px] text-slate-400">{isBn ? opt.labelEn : opt.labelBn}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Step 5: Unions / City Corp Wards / Custom Ward or Locality */}
          {step === 'locality' && (
            <div className="space-y-3">
              {localAreas.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-48 overflow-y-auto pr-1">
                  {localAreas
                    .filter((a) => !lower || a.name.toLowerCase().includes(lower) || a.bnName.includes(term.trim()))
                    .map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          applyAndSync(
                            {
                              ...value,
                              localAreaId: a.id,
                              wardOrLocality: wardInput || undefined,
                            },
                            false,
                          );
                        }}
                        className={cn(
                          'flex flex-col items-start rounded-xl border px-3 py-2 text-left transition-all cursor-pointer',
                          value.localAreaId === a.id
                            ? 'border-teal-600 bg-teal-50 text-teal-800'
                            : 'border-slate-200 hover:border-teal-300 hover:bg-slate-50',
                        )}
                      >
                        <span className="text-xs font-bold truncate w-full">{isBn ? a.bnName : a.name}</span>
                        <span className="text-[10px] text-slate-400 truncate w-full">{isBn ? a.name : a.bnName}</span>
                      </button>
                    ))}
                </div>
              )}

              {/* Custom Ward / Village / Road Entry */}
              <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
                <input
                  value={wardInput}
                  onChange={(e) => setWardInput(e.target.value)}
                  placeholder={isBn ? 'ওয়ার্ড নং, পাড়া, মহল্লা বা রোডের নাম লিখুন...' : 'Optional: Enter Ward No, Road, or Locality...'}
                  className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
                <button
                  type="button"
                  onClick={() =>
                    applyAndSync(
                      {
                        ...value,
                        wardOrLocality: wardInput.trim() || undefined,
                      },
                      false,
                    )
                  }
                  className="rounded-xl bg-teal-600 hover:bg-teal-700 px-4 py-2 text-xs font-bold text-white shadow-xs transition-colors cursor-pointer"
                >
                  {isBn ? 'ম্যাপে খুঁজুন' : 'Show on Map'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
