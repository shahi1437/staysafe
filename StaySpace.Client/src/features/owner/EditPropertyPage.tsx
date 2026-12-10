import React from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { ArrowLeft, CheckCircle, Loader2, Save } from 'lucide-react';
import toast from 'react-hot-toast';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { PropertyPhotoUploader } from '../../components/properties/PropertyPhotoUploader';
import { PropertySafetyFormCard } from '../../components/properties/PropertySafetyFormCard';
import { PropertyPoliceVerificationCard } from '../../components/properties/PropertyPoliceVerificationCard';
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
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [loading, setLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [images, setImages] = React.useState<string[]>([]);
  const [selectedAmenities, setSelectedAmenities] = React.useState<string[]>([]);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors },
  } = useForm<EditPropertyForm>({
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
        toast.error('Failed to load property details.');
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
        propertyType: data.propertyType,
        genderTarget: data.genderTarget,
        rentalTarget: data.rentalTarget,
        address: data.address,
        area: data.area,
        city: data.city,
        houseHoldingNumber: data.houseHoldingNumber?.trim() || undefined,
        flatSizeSqFt:
          data.flatSizeSqFt && !Number.isNaN(Number(data.flatSizeSqFt))
            ? Number(data.flatSizeSqFt)
            : undefined,
        baseRent: Number(data.baseRent),
        gasBill: Number(data.gasBill || 0),
        waterBill: Number(data.waterBill || 0),
        termsAndConditions: data.termsAndConditions?.trim() || undefined,
        totalFloors: Math.max(1, Math.trunc(Number(data.totalFloors || 1))),
        totalRooms: Math.trunc(Number(data.totalRooms)),
        amenities: selectedAmenities,
        coverImageUrl: images[0] || undefined,
        imageUrls: images,
      });
      toast.success('Property details & photos updated!');
      navigate('/portal/owner/properties');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update property.');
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
            <ArrowLeft className="h-3.5 w-3.5" /> Back to My Properties
          </button>
          <h1 className="text-2xl font-bold text-slate-800">Edit Property Listing</h1>
          <p className="text-sm text-slate-500 mt-1">
            Update rent, gas/water utility bills, house holding info, terms, and photos (&le; 3 MB)
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Card>
          <CardHeader>
            <h2 className="font-bold text-slate-800 text-base">Property Details & Location</h2>
          </CardHeader>
          <CardBody className="space-y-4">
            <Input
              label="Property Listing Title"
              {...register('title', { required: true })}
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Select
                label="Property Type"
                options={[
                  { value: 'Hostel', label: 'Hostel' },
                  { value: 'Mess', label: 'Mess' },
                  { value: 'Apartment', label: 'Apartment' },
                  { value: 'Sublet', label: 'Sublet' },
                  { value: 'Room', label: 'Single Room' },
                ]}
                {...register('propertyType')}
              />
              <Select
                label="Target Tenants"
                options={[
                  { value: 'Male', label: 'Male / Boys' },
                  { value: 'Female', label: 'Female / Girls' },
                  { value: 'Family', label: 'Family' },
                  { value: 'Any', label: 'Any / Bachelor' },
                ]}
                {...register('genderTarget')}
              />
              <Select
                label="Rental Mode"
                options={[
                  { value: 'PerSeat', label: 'Per Seat / Bed (Hostel)' },
                  { value: 'SingleRoom', label: 'Single Private Room' },
                  { value: 'WholeFlat', label: 'Entire Flat / Apartment' },
                ]}
                {...register('rentalTarget')}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Division"
                options={ALL_DIVISIONS.map((d) => ({ value: d, label: `${d} Division` }))}
                {...register('division')}
              />
              <Select
                label="District / City"
                options={availableDistricts.map((city) => ({ value: city, label: city }))}
                {...register('city')}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input label="Area / Neighborhood" {...register('area', { required: true })} />
              <Input label="House / Holding Number" {...register('houseHoldingNumber')} />
              <Input label="Full Physical Address" {...register('address', { required: true })} />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="font-bold text-slate-800 text-base">Rent, Size, Utilities & Terms</h2>
          </CardHeader>
          <CardBody className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Base Rent (BDT/mo)"
                type="number"
                min={1}
                {...register('baseRent', { valueAsNumber: true })}
              />
              <Input
                label="Gas Bill (BDT/mo)"
                type="number"
                min={0}
                {...register('gasBill', { valueAsNumber: true })}
              />
              <Input
                label="Water Bill (BDT/mo)"
                type="number"
                min={0}
                {...register('waterBill', { valueAsNumber: true })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Flat Size (sq ft)"
                type="number"
                min={1}
                step={1}
                error={errors.flatSizeSqFt?.message}
                {...register('flatSizeSqFt', {
                  valueAsNumber: true,
                  validate: (value) =>
                    value === undefined ||
                    Number.isNaN(value) ||
                    (Number.isInteger(value) && value >= 1) ||
                    'Flat size must be a positive whole number.',
                })}
              />
              <Input
                label="Room Count"
                type="number"
                min={1}
                step={1}
                error={errors.totalRooms?.message}
                {...register('totalRooms', {
                  valueAsNumber: true,
                  required: 'Room count is required.',
                  validate: (value) =>
                    (Number.isInteger(value) && value >= 1) ||
                    'Room count must be a positive whole number (at least 1).',
                })}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-slate-700">Detailed Description</label>
                <textarea
                  rows={4}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  {...register('description')}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-slate-700">House Rules & Terms</label>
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
            <h2 className="font-bold text-slate-800 text-base">Amenities & Photos</h2>
          </CardHeader>
          <CardBody className="space-y-6">
            <div>
              <label className="text-sm font-medium text-slate-700 block mb-2">Included Amenities</label>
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
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="lg" disabled={saving}>
                <Save className="h-4 w-4" />
                {saving ? 'Saving Changes...' : 'Save Property Updates'}
              </Button>
            </div>
          </CardBody>
        </Card>
      </form>

      {id && <PropertySafetyFormCard propertyId={id} />}
      {id && <PropertyPoliceVerificationCard propertyId={id} />}
    </div>
  );
};
