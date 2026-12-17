import React from 'react';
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
import { LocationField } from '../../components/properties/LocationField';
import type { Pin } from '../../components/properties/LocationPicker';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { BANGLADESH_DIVISIONS, ALL_DIVISIONS } from '../../data/bangladeshLocations';

interface PropertyForm {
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

export const AddPropertyPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [step, setStep] = React.useState(1);
  const [submitting, setSubmitting] = React.useState(false);
  const [uploadedImages, setUploadedImages] = React.useState<string[]>([]);
  // Null until the owner moves the pin, so an untouched map changes nothing.
  const [pin, setPin] = React.useState<Pin | null>(null);
  const [selectedAmenities, setSelectedAmenities] = React.useState<string[]>([
    'WiFi',
    'Generator',
  ]);

  const {
    register,
    handleSubmit,
    watch,
    trigger,
    formState: { errors },
  } = useForm<PropertyForm>({
    defaultValues: {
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

  const selectedDivision = watch('division') || 'Dhaka';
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
      toast.error('Please log in as an owner.');
      return;
    }
    try {
      setSubmitting(true);
      const landmarkNote = data.nearbyLandmark ? ` Near: ${data.nearbyLandmark}.` : '';
      const payload = {
        title: data.title,
        description: data.description || `${data.title} located in ${data.area}, ${data.city} (${data.division} Division).${landmarkNote} Verified residential property with modern facilities.`,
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
      toast.success('Property submitted for Admin verification & moderation!');
      navigate('/portal/owner/properties');
    } catch (err) {
      toast.error('Failed to create property. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-800">Add New Property Listing</h1>
        <p className="text-slate-500 mt-1">
          Complete the guided setup to list your hostel, mess, flat, or single room.
        </p>
      </div>

      {/* Stepper */}
      <div className="grid grid-cols-3 gap-2">
        {[
          { num: 1, label: '1. Basic Info & Location' },
          { num: 2, label: '2. Units & Inventory' },
          { num: 3, label: '3. Amenities & Publish' },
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
              <h2 className="font-bold text-slate-800 text-base">Step 1: Property Details & Location</h2>
              <p className="text-xs text-slate-400 mt-0.5">Define your property category and neighborhood</p>
            </CardHeader>
            <CardBody className="space-y-4">
              <Input
                label="Property Listing Title"
                placeholder="e.g. Dhanmondi Executive Boys Hostel"
                {...register('title', { required: 'Title is required' })}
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
                  label="Area / Neighborhood"
                  placeholder="e.g. Dhanmondi, Uttara, GEC, Mirpur"
                  {...register('area', { required: 'Area is required' })}
                />
                <Input
                  label="House / Holding Number (Optional)"
                  placeholder="e.g. Holding 42/B, Sector 7"
                  {...register('houseHoldingNumber')}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label="Nearby Landmark / Transit (Optional)"
                  placeholder="e.g. 3 mins from Metro Station / Main Road"
                  {...register('nearbyLandmark')}
                />
                <Input
                  label="Full Physical Address"
                  placeholder="e.g. House 14, Road 8/A, Block C, Sector 7"
                  {...register('address', { required: 'Address is required' })}
                />
              </div>

              <LocationField value={pin} onChange={setPin} />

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
                      toast.error('Please enter Property Title, Area, and Address first.');
                      return;
                    }
                    setStep(2);
                  }}
                >
                  Next: Setup Units <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </CardBody>
          </Card>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <Card>
            <CardHeader>
              <h2 className="font-bold text-slate-800 text-base">Step 2: Inventory & Capacity Setup</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Setup your floors, rooms, bed capacity, and monthly rates
              </p>
            </CardHeader>
            <CardBody className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Total Building Floors"
                  type="number"
                  {...register('totalFloors', { valueAsNumber: true })}
                />
                <Input
                  label="Total Rental Rooms"
                  type="number"
                  {...register('totalRooms', { valueAsNumber: true })}
                />
                <Input
                  label="Base Monthly Rent (BDT)"
                  type="number"
                  placeholder="6500"
                  {...register('baseRent', { valueAsNumber: true })}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Input
                  label="Flat / Unit Size (sq ft, optional)"
                  type="number"
                  placeholder="e.g. 1150"
                  {...register('flatSizeSqFt', { valueAsNumber: true })}
                />
                <Input
                  label="Gas Bill (BDT / month)"
                  type="number"
                  placeholder="500"
                  {...register('gasBill', { valueAsNumber: true })}
                />
                <Input
                  label="Water Bill (BDT / month)"
                  type="number"
                  placeholder="300"
                  {...register('waterBill', { valueAsNumber: true })}
                />
              </div>

              <div className="rounded-xl border border-teal-100 bg-teal-50/70 p-4 text-xs text-teal-800 space-y-1">
                <p className="font-semibold flex items-center gap-1.5">
                  <Lightbulb className="h-4 w-4 text-teal-600 shrink-0" />
                  Granular Bed Configuration Notice
                </p>
                <p>
                  StaySpace automatically scaffolds individual Seat records (Bed A, Bed B, Bed C) for
                  each room. You can visually inspect and toggle individual vacancy in the Unit Matrix.
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-slate-700">Detailed Description</label>
                <textarea
                  rows={3}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  placeholder="Describe your apartment, room, or hostel, nearby landmarks (metro, offices, markets, campuses), transport access, and house rules..."
                  {...register('description')}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-slate-700">House Rules & Terms (Optional)</label>
                <textarea
                  rows={2}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  placeholder="e.g. Curfew at 10:30 PM, 30 days notice before move-out, 1 month advance security deposit..."
                  {...register('termsAndConditions')}
                />
              </div>

              <div className="flex justify-between pt-4">
                <Button type="button" variant="secondary" onClick={() => setStep(1)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button type="button" onClick={() => setStep(3)}>
                  Next: Amenities & Photos <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </CardBody>
          </Card>
        )}

        {/* Step 3 */}
        {step === 3 && (
          <Card>
            <CardHeader>
              <h2 className="font-bold text-slate-800 text-base">Step 3: Facilities, Photos & Publish</h2>
              <p className="text-xs text-slate-400 mt-0.5">Select all included amenities and verify listing</p>
            </CardHeader>
            <CardBody className="space-y-6">
              <div>
                <label className="text-sm font-medium text-slate-700 block mb-2">Available Amenities</label>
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
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                  {submitting ? 'Submitting...' : 'Submit & Publish Property'}
                </Button>
              </div>
            </CardBody>
          </Card>
        )}
      </form>
    </div>
  );
};

