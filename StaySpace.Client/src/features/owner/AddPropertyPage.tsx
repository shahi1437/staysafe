import React from 'react';
import { useTr } from '../../lib/tr';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import {
  Building2,
  MapPin,
  BedDouble,
  CheckCircle,
  ArrowRight,
  ArrowLeft,
  Lightbulb,
} from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { PropertyPhotoUploader } from '../../components/properties/PropertyPhotoUploader';
import toast from 'react-hot-toast';
import { findDistrict } from '../../lib/districtName';
import { placeAt } from '../../lib/geoPlace';
import { LocationField } from '../../components/properties/LocationField';
import type { Pin } from '../../components/properties/LocationPicker';
import { useI18nStore } from '../../store/i18nStore';
import { SpeakListing } from './SpeakListing';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { BANGLADESH_DIVISIONS, ALL_DIVISIONS } from '../../data/bangladeshLocations';

interface PropertyForm {
  videoUrl?: string;
  title: string;
  propertyType: string;
  genderTarget: string;
  rentalTarget: string;
  division: string;
  city: string;
  area: string;
  houseHoldingNumber?: string;
  nearbyLandmark?: string;
  address: string;
  flatSizeSqFt?: number;
  baseRent: number;
  gasBill: number;
  waterBill: number;
  totalFloors: number;
  totalRooms: number;
  description: string;
  termsAndConditions?: string;
}

const AMENITY_OPTIONS = [
  'WiFi',
  'Generator',
  'AC',
  'Meal',
  'Attached Bath',
  'Balcony',
  'CCTV',
  'Main Road / Metro Access',
  'Near Market & Transit',
  'Lift',
  'Refrigerator Access',
  'Daily Cleaning',
];

const DRAFT_KEY = 'stayspace-new-home';

interface Draft {
  form: PropertyForm;
  images: string[];
  amenities: string[];
  pin: Pin | null;
}

function readDraft(): Draft | null {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null');
  } catch {
    return null;
  }
}

function writeDraft(draft: Draft | null) {
  try {
    if (draft) localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    else localStorage.removeItem(DRAFT_KEY);
  } catch {
    // Without storage the form works as before, it is only not remembered.
  }
}

export const AddPropertyPage: React.FC = () => {
  const tr = useTr();
  const isBn = useI18nStore((st) => st.lang) === 'bn';
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [draft] = React.useState(readDraft);
  const [step, setStep] = React.useState(1);
  const [submitting, setSubmitting] = React.useState(false);
  const [uploadedImages, setUploadedImages] = React.useState<string[]>(draft?.images ?? []);
  // Null until the owner moves the pin, so an untouched map changes nothing.
  const [pin, setPin] = React.useState<Pin | null>(draft?.pin ?? null);
  const [selectedAmenities, setSelectedAmenities] = React.useState<string[]>(draft?.amenities ?? ['WiFi', 'Generator']);

  const {
    register,
    handleSubmit,
    watch,
    trigger,
    setValue,
    getValues,
    formState: { errors },
  } = useForm<PropertyForm>({
    defaultValues: draft?.form ?? {
      division: 'Dhaka',
      city: 'Dhaka',
      propertyType: 'Hostel',
      genderTarget: 'Male',
      rentalTarget: 'PerSeat',
      totalFloors: 3,
      totalRooms: 6,
      baseRent: 6500,
      gasBill: 500,
      waterBill: 300,
    },
  });

  const [mapWorks, setMapWorks] = React.useState(true);
  const pinRun = React.useRef(0);
  /** The pin also fills in the area and address, but never over what the owner has typed. */
  const placePin = async (at: Pin) => {
    setPin(at);
    const run = ++pinRun.current;
    if (getValues('area')?.trim()) return;
    const place = await placeAt(at.latitude, at.longitude);
    if (!place?.area || run !== pinRun.current || getValues('area')?.trim()) return;
    const found = await findDistrict(place.district);
    if (run !== pinRun.current) return;
    if (found) {
      setValue('division', found.division);
      setValue('city', found.city);
    } else {
      toast(isBn ? 'জেলা নিজে বেছে নিন।' : 'Please choose the district yourself.');
    }
    setValue('area', place.area, { shouldDirty: true, shouldValidate: true });
    if (!getValues('address')?.trim() && place.address) setValue('address', place.address, { shouldDirty: true, shouldValidate: true });
  };

  const selectedDivision = watch('division') || 'Dhaka';

  // Half a form survives a lost connection or a phone call.
  const form = watch();
  React.useEffect(() => {
    if (!form.title && !form.area && uploadedImages.length === 0) return;
    const timer = setTimeout(() => writeDraft({ form, images: uploadedImages, amenities: selectedAmenities, pin }), 600);
    return () => clearTimeout(timer);
  });
  const availableDistricts = React.useMemo(() => {
    return BANGLADESH_DIVISIONS.find((d) => d.division === selectedDivision)?.districts ?? ['Dhaka'];
  }, [selectedDivision]);

  const toggleAmenity = (name: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(name) ? prev.filter((a) => a !== name) : [...prev, name]
    );
  };

  const onSubmit = async (data: PropertyForm) => {
    if (!user?.id) {
      toast.error(tr("Please log in as an owner."));
      return;
    }
    try {
      setSubmitting(true);
      const landmarkNote = data.nearbyLandmark ? ` Near: ${data.nearbyLandmark}.` : '';
      const payload = {
        title: data.title,
        description: data.description || `${data.title} located in ${data.area}, ${data.city} (${data.division} Division).${landmarkNote} Verified residential property with modern facilities.`,
        videoUrl: data.videoUrl?.trim() || undefined,
        propertyType: data.propertyType,
        genderTarget: data.genderTarget,
        rentalTarget: data.rentalTarget,
        address: data.address,
        area: data.area,
        city: data.city,
        latitude: pin?.latitude,
        longitude: pin?.longitude,
        houseHoldingNumber: data.houseHoldingNumber?.trim() || undefined,
        flatSizeSqFt: data.flatSizeSqFt && !Number.isNaN(Number(data.flatSizeSqFt)) ? Number(data.flatSizeSqFt) : undefined,
        baseRent: Number(data.baseRent),
        gasBill: Number(data.gasBill || 0),
        waterBill: Number(data.waterBill || 0),
        termsAndConditions: data.termsAndConditions?.trim() || undefined,
        totalFloors: Number(data.totalFloors),
        totalRooms: Number(data.totalRooms),
        amenities: selectedAmenities,
        coverImageUrl: uploadedImages[0] || 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800&q=70',
        imageUrls: uploadedImages,
      };
      await apiClient.post('/client/properties', payload);
      writeDraft(null);
      toast.success(tr("Property submitted for Admin verification & moderation!"));
      navigate('/portal/owner/properties');
    } catch (err) {
      toast.error(tr("Failed to create property. Please try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">{tr("Add New Property Listing")}</h1>
        <p className="text-slate-500 mt-1">
          {tr("Complete the guided setup to list your hostel, mess, flat, or single room.")}
        </p>
      </div>

      {draft && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-slate-700">
          {isBn ? 'আপনার আগের অসমাপ্ত লেখা ফিরিয়ে আনা হয়েছে।' : 'Your unfinished listing is back.'}
          <button type="button" className="font-bold text-teal-700 hover:underline cursor-pointer" onClick={() => { writeDraft(null); window.location.reload(); }}>
            {isBn ? 'নতুন করে শুরু করি' : 'Start again'}
          </button>
        </div>
      )}

      <SpeakListing
        onFound={(found) => {
          (Object.entries(found) as [keyof PropertyForm, never][]).forEach(([key, value]) => setValue(key, value, { shouldDirty: true }));
        }}
      />

      {/* Stepper */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { num: 1, label: tr("1. Basic Info & Location") },
          { num: 2, label: tr("2. Units & Inventory") },
          { num: 3, label: tr("3. Amenities & Publish") },
        ].map((s) => (
          <div
            key={s.num}
            className={`p-3 rounded-xl border text-center transition-all ${
              step === s.num
                ? 'border-teal-600 bg-teal-50 text-teal-800 font-bold'
                : step > s.num
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700 font-medium'
                : 'border-slate-100 bg-white text-slate-400'
            }`}
          >
            <span className="text-xs sm:text-sm">{s.label}</span>
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Step 1 */}
        {step === 1 && (
          <Card>
            <CardHeader>
              <h2 className="font-bold text-slate-800 text-base">{tr("Step 1: Property Details & Location")}</h2>
              <p className="text-xs text-slate-400 mt-0.5">{tr("Define your property category and neighborhood")}</p>
            </CardHeader>
            <CardBody className="space-y-4">
              <Input
                label={tr("Property Listing Title")}
                placeholder={tr("e.g. Dhanmondi Executive Boys Hostel")}
                {...register('title', { required: tr("Title is required") })}
              />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Select
                  label={tr("Property Type")}
                  options={[
                    { value: 'Hostel', label: tr("Hostel") },
                    { value: 'Mess', label: tr("Mess") },
                    { value: 'Apartment', label: tr("Apartment") },
                    { value: 'Sublet', label: tr("Sublet") },
                    { value: 'Room', label: tr("Single Room") },
                  ]}
                  {...register('propertyType')}
                />
                <Select
                  label={tr("Target Tenants")}
                  options={[
                    { value: 'Male', label: tr("Male / Boys") },
                    { value: 'Female', label: tr("Female / Girls") },
                    { value: 'Family', label: tr("Family") },
                    { value: 'Any', label: tr("Any / Bachelor") },
                  ]}
                  {...register('genderTarget')}
                />
                <Select
                  label={tr("Rental Mode")}
                  options={[
                    { value: 'PerSeat', label: tr("Per Seat / Bed (Hostel)") },
                    { value: 'SingleRoom', label: tr("Single Private Room") },
                    { value: 'WholeFlat', label: tr("Entire Flat / Apartment") },
                  ]}
                  {...register('rentalTarget')}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Select
                  label="Division (বিভাগ)"
                  options={ALL_DIVISIONS.map((d) => ({ value: d, label: `${d} Division` }))}
                  {...register('division')}
                />
                <Select
                  label="District / City (জেলা/শহর)"
                  options={availableDistricts.map((city) => ({ value: city, label: city }))}
                  {...register('city')}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={tr("Area / Neighborhood")}
                  placeholder={tr("e.g. Dhanmondi, Uttara, GEC, Mirpur")}
                  {...register('area', { required: tr("Area is required") })}
                />
                <Input
                  label={tr("House / Holding Number (Optional)")}
                  placeholder={tr("e.g. Holding 42/B, Sector 7")}
                  {...register('houseHoldingNumber')}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={tr("Nearby Landmark / Transit (Optional)")}
                  placeholder={tr("e.g. 3 mins from Metro Station / Main Road")}
                  {...register('nearbyLandmark')}
                />
                <Input
                  label={tr("Full Physical Address")}
                  placeholder={tr("e.g. House 14, Road 8/A, Block C, Sector 7")}
                  {...register('address', { required: tr("Address is required") })}
                />
              </div>

              <LocationField value={pin} onChange={(at) => void placePin(at)} onUnavailable={() => setMapWorks(false)} hint={[form.area, form.city].filter(Boolean).join(', ')} />

              {(errors.title || errors.area || errors.address) && (
                <p className="text-xs text-rose-600 font-medium">
                  {errors.title?.message || errors.area?.message || errors.address?.message}
                </p>
              )}

              <div className="flex justify-end pt-4">
                <Button
                  type="button"
                  onClick={async () => {
                    const ok = await trigger(['title', 'area', 'address']);
                    if (!ok) {
                      toast.error(tr("Please enter Property Title, Area, and Address first."));
                      return;
                    }
                    if (!pin && mapWorks) {
                      toast.error(isBn ? 'ম্যাপ খুলে বাসার ঠিক জায়গায় পিন দিন। তাহলে কাছের মানুষ বাসাটি খুঁজে পাবেন।' : 'Open the map and put the pin on the home, so people nearby can find it.', { duration: 6000 });
                      return;
                    }
                    setStep(2);
                  }}
                >
                  {tr("Next: Setup Units")}{' '} <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </CardBody>
          </Card>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <Card>
            <CardHeader>
              <h2 className="font-bold text-slate-800 text-base">{tr("Step 2: Inventory & Capacity Setup")}</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {tr("Setup your floors, rooms, bed capacity, and monthly rates")}
              </p>
            </CardHeader>
            <CardBody className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label={tr("Total Building Floors")}
                  type="number"
                  {...register('totalFloors', { valueAsNumber: true })}
                />
                <Input
                  label={tr("Total Rental Rooms")}
                  type="number"
                  {...register('totalRooms', { valueAsNumber: true })}
                />
                <Input
                  label={tr("Base Monthly Rent (BDT)")}
                  type="number"
                  placeholder="6500"
                  {...register('baseRent', { valueAsNumber: true })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label={tr("Flat / Unit Size (sq ft, optional)")}
                  type="number"
                  placeholder="e.g. 1150"
                  {...register('flatSizeSqFt', { valueAsNumber: true })}
                />
                <Input
                  label={tr("Gas Bill (BDT / month)")}
                  type="number"
                  placeholder="500"
                  {...register('gasBill', { valueAsNumber: true })}
                />
                <Input
                  label={tr("Water Bill (BDT / month)")}
                  type="number"
                  placeholder="300"
                  {...register('waterBill', { valueAsNumber: true })}
                />
              </div>

              <div className="rounded-xl border border-teal-100 bg-teal-50/70 p-4 text-xs text-teal-800 space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <Lightbulb className="h-4 w-4 text-teal-600 shrink-0" />
                  {tr("Granular Bed Configuration Notice")}
                </p>
                <p>
                  {tr("StaySpace automatically scaffolds individual Seat records (Bed A, Bed B, Bed C) for each room. You can visually inspect and toggle individual vacancy in the Unit Matrix.")}
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-slate-700">{tr("Detailed Description")}</label>
                <textarea
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  placeholder={tr("Describe your apartment, room, or hostel, nearby landmarks (metro, offices, markets, campuses), transport access, and house rules...")}
                  {...register('description')}
                />
              </div>

              <Input label={tr("Video link (YouTube, Facebook or Google Drive)")} type="url" {...register('videoUrl')} />

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-slate-700">{tr("House Rules & Terms (Optional)")}</label>
                <textarea
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  placeholder={tr("e.g. Curfew at 10:30 PM, 30 days notice before move-out, 1 month advance security deposit...")}
                  {...register('termsAndConditions')}
                />
              </div>

              <div className="flex justify-between pt-4">
                <Button type="button" variant="secondary" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4" /> {' '}{tr("Back")}
                </Button>
                <Button type="button" onClick={() => setStep(3)}>
                  {tr("Next: Amenities & Photos")}{' '} <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </CardBody>
          </Card>
        )}

        {/* Step 3 */}
        {step === 3 && (
          <Card>
            <CardHeader>
              <h2 className="font-bold text-slate-800 text-base">{tr("Step 3: Facilities, Photos & Publish")}</h2>
              <p className="text-xs text-slate-400 mt-0.5">{tr("Select all included amenities and verify listing")}</p>
            </CardHeader>
            <CardBody className="space-y-6">
              <div>
                <label className="text-sm font-medium text-slate-700 block mb-2">{tr("Available Amenities")}</label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {AMENITY_OPTIONS.map((name) => {
                    const active = selectedAmenities.includes(name);
                    return (
                      <button
                        type="button"
                        key={name}
                        onClick={() => toggleAmenity(name)}
                        className={`flex items-center gap-2 p-3 rounded-xl border text-left text-xs font-medium transition-all ${
                          active
                            ? 'border-teal-600 bg-teal-50 text-teal-800 shadow-xs'
                            : 'border-slate-200 bg-white text-slate-600 hover:border-teal-200'
                        }`}
                      >
                        <CheckCircle
                          className={`h-4 w-4 shrink-0 ${active ? 'text-teal-600' : 'text-slate-300'}`}
                        />
                        {name}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Real Photo Upload (Max 3 MB per image) */}
              <PropertyPhotoUploader
                images={uploadedImages}
                onChange={setUploadedImages}
              />

              <div className="flex justify-between pt-4 border-t border-slate-100">
                <Button type="button" variant="secondary" onClick={() => setStep(2)}>
                  <ArrowLeft className="h-4 w-4" /> {' '}{tr("Back")}
                </Button>
                <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                  {submitting ? tr("Submitting...") : tr("Submit & Publish Property")}
                </Button>
              </div>
            </CardBody>
          </Card>
        )}
      </form>
    </div>
  );
};

