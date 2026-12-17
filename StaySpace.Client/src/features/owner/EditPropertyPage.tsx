import React from 'react';
import { useTr } from '../../lib/tr';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, CheckCircle, Loader2, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { PropertyPhotoUploader } from '../../components/properties/PropertyPhotoUploader';
import { useI18nStore } from '../../store/i18nStore';
import { LocationField } from '../../components/properties/LocationField';
import type { Pin } from '../../components/properties/LocationPicker';
import apiClient from '../../lib/apiClient';
import { ALL_DIVISIONS, BANGLADESH_DIVISIONS } from '../../data/bangladeshLocations';
import type { Property } from '../../types/property.types';

interface EditPropertyForm {
  title: string;
  propertyType: string;
  genderTarget: string;
  rentalTarget: string;
  division: string;
  city: string;
  area: string;
  houseHoldingNumber?: string;
  address: string;
  flatSizeSqFt?: number;
  baseRent: number;
  gasBill: number;
  waterBill: number;
  totalFloors: number;
  totalRooms: number;
  description: string;
  videoUrl?: string;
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

export const EditPropertyPage: React.FC = () => {
  const tr = useTr();
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [images, setImages] = React.useState<string[]>([]);
  // Null until the owner moves the pin, so an untouched map changes nothing.
  const [pin, setPin] = React.useState<Pin | null>(null);
  const [needsPin, setNeedsPin] = React.useState(false);
  const [savedPin, setSavedPin] = React.useState<Pin | null>(null);
  const [selectedAmenities, setSelectedAmenities] = React.useState<string[]>([]);

  const { register, handleSubmit, watch, reset } = useForm<EditPropertyForm>({
    defaultValues: {
      division: 'Dhaka',
      city: 'Dhaka',
      propertyType: 'Hostel',
      genderTarget: 'Male',
      rentalTarget: 'PerSeat',
      totalFloors: 3,
      totalRooms: 4,
      baseRent: 6500,
      gasBill: 0,
      waterBill: 0,
    },
  });

  const selectedDivision = watch('division') || 'Dhaka';
  const availableDistricts = React.useMemo(() => {
    return BANGLADESH_DIVISIONS.find((d) => d.division === selectedDivision)?.districts ?? ['Dhaka'];
  }, [selectedDivision]);

  React.useEffect(() => {
    if (!id) return;
    let active = true;
    const load = async () => {
      try {
        setLoading(true);
        const res = await apiClient.get(`/client/properties/${id}`);
        const p: Property = res.data?.data ?? res.data;
        if (!active || !p) return;
        setNeedsPin(Boolean(p.isApproximateLocation));
        if (!p.isApproximateLocation && p.latitude != null && p.longitude != null) setSavedPin({ latitude: p.latitude, longitude: p.longitude });

        const divMatch = BANGLADESH_DIVISIONS.find((d) =>
          d.districts.some((dist) => dist.toLowerCase() === (p.city || '').toLowerCase()),
        );

        reset({
          title: p.title,
          propertyType: p.propertyType || 'Hostel',
          genderTarget: p.genderTarget || 'Male',
          rentalTarget: p.rentalTarget || 'PerSeat',
          division: divMatch?.division ?? 'Dhaka',
          city: p.city || 'Dhaka',
          area: p.area || '',
          houseHoldingNumber: p.houseHoldingNumber || '',
          address: p.address || '',
          flatSizeSqFt: p.flatSizeSqFt ?? undefined,
          baseRent: p.baseRent || 0,
          gasBill: p.gasBill || 0,
          waterBill: p.waterBill || 0,
          totalFloors: Math.max(1, ...(p.rooms?.map((r) => r.floorNumber || 1) ?? [1])),
          totalRooms: p.roomCount || p.rooms?.length || 1,
          description: p.description || '',
          videoUrl: p.videoUrl || '',
          termsAndConditions: p.termsAndConditions || '',
        });

        const existingAmenities = (p.amenities || [])
          .map((a) => (typeof a === 'string' ? a : a.name))
          .filter(Boolean);
        setSelectedAmenities(existingAmenities);

        const existingImages = (p.images || [])
          .map((img) => (typeof img === 'string' ? img : img.imageUrl))
          .filter(Boolean);
        if (existingImages.length > 0) {
          setImages(existingImages);
        } else if (p.coverImageUrl) {
          setImages([p.coverImageUrl]);
        }
      } catch {
        toast.error(tr("Failed to load property details."));
        navigate('/portal/owner/properties');
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [id, navigate, reset]);

  const toggleAmenity = (name: string) => {
    setSelectedAmenities((prev) =>
      prev.includes(name) ? prev.filter((a) => a !== name) : [...prev, name],
    );
  };

  const onSubmit = async (data: EditPropertyForm) => {
    if (!id) return;
    try {
      setSaving(true);
      await apiClient.put(`/client/properties/${id}`, {
        title: data.title,
        description: data.description,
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
        flatSizeSqFt:
          data.flatSizeSqFt && !Number.isNaN(Number(data.flatSizeSqFt))
            ? Number(data.flatSizeSqFt)
            : undefined,
        baseRent: Number(data.baseRent),
        gasBill: Number(data.gasBill || 0),
        waterBill: Number(data.waterBill || 0),
        termsAndConditions: data.termsAndConditions?.trim() || undefined,
        totalFloors: Number(data.totalFloors || 1),
        totalRooms: Number(data.totalRooms || 1),
        amenities: selectedAmenities,
        coverImageUrl: images[0] || undefined,
        imageUrls: images,
      });
      toast.success(tr("Saved! If you changed the text, address or photos, the listing goes live again after admin approval."), { duration: 6000 });
      navigate('/portal/owner/properties');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || tr("Failed to update property."));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center py-20">
        <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => navigate('/portal/owner/properties')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-teal-700 mb-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> {' '}{tr("Back to My Properties")}
          </button>
          <h1 className="text-2xl font-bold text-slate-800">{tr("Edit Property Listing")}</h1>
          <p className="text-sm text-slate-500 mt-1">
            {tr("Update rent, gas/water utility bills, house holding info, terms, and photos (≤ 3 MB)")}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <h2 className="font-bold text-slate-800 text-base">{tr("Property Details & Location")}</h2>
          </CardHeader>
          <CardBody className="space-y-4">
            <Input
              label={tr("Property Listing Title")}
              {...register('title', { required: true })}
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
                label={tr("Division")}
                options={ALL_DIVISIONS.map((d) => ({ value: d, label: `${d} Division` }))}
                {...register('division')}
              />
              <Select
                label={tr("District / City")}
                options={availableDistricts.map((city) => ({ value: city, label: city }))}
                {...register('city')}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input label={tr("Area / Neighborhood")} {...register('area', { required: true })} />
              <Input label={tr("House / Holding Number")} {...register('houseHoldingNumber')} />
              <Input label={tr("Full Physical Address")} {...register('address', { required: true })} />
            </div>

            {needsPin && !pin && (
              <p className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm font-medium text-slate-800">
                {isBn ? 'এই বাসার জায়গা এখন আনুমানিক। ম্যাপে ঠিক বাসার ওপর পিন দিয়ে সেভ করুন।' : 'The place of this home is only a guess now. Put the pin on the home and save.'}
              </p>
            )}
            <LocationField startOpen={needsPin} value={pin ?? savedPin} onChange={setPin} hint={[watch('area'), watch('city')].filter(Boolean).join(', ')} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="font-bold text-slate-800 text-base">{tr("Rent, Size, Utilities & Terms")}</h2>
          </CardHeader>
          <CardBody className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Input
                label={tr("Base Rent (BDT/mo)")}
                type="number"
                {...register('baseRent', { valueAsNumber: true })}
              />
              <Input
                label={tr("Gas Bill (BDT/mo)")}
                type="number"
                {...register('gasBill', { valueAsNumber: true })}
              />
              <Input
                label={tr("Water Bill (BDT/mo)")}
                type="number"
                {...register('waterBill', { valueAsNumber: true })}
              />
              <Input
                label={tr("Flat Size (sq ft)")}
                type="number"
                {...register('flatSizeSqFt', { valueAsNumber: true })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-slate-700">{tr("Detailed Description")}</label>
                <textarea
                  rows={4}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  {...register('description')}
                />
              </div>
            <Input label={tr("Video link (YouTube, Facebook or Google Drive)")} type="url" {...register('videoUrl')} />
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-slate-700">{tr("House Rules & Terms")}</label>
                <textarea
                  rows={4}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  {...register('termsAndConditions')}
                />
              </div>
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="font-bold text-slate-800 text-base">{tr("Amenities & Photos")}</h2>
          </CardHeader>
          <CardBody className="space-y-6">
            <div>
              <label className="text-sm font-medium text-slate-700 block mb-2">{tr("Included Amenities")}</label>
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
                          ? 'border-teal-600 bg-teal-50 text-teal-800'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-teal-200'
                      }`}
                    >
                      <CheckCircle className={`h-4 w-4 shrink-0 ${active ? 'text-teal-600' : 'text-slate-300'}`} />
                      {name}
                    </button>
                  );
                })}
              </div>
            </div>

            <PropertyPhotoUploader images={images} onChange={setImages} />

            <div className="flex justify-end gap-3 pt-4 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate('/portal/owner/properties')}
              >
                {tr("Cancel")}
              </Button>
              <Button type="submit" variant="primary" size="lg" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? tr("Saving Changes...") : tr("Save Property Updates")}
              </Button>
            </div>
          </CardBody>
        </Card>
      </form>
    </div>
  );
};
