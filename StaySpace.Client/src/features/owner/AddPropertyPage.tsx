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
  Upload,
} from 'lucide-react';
import { Card, CardBody, CardHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import toast from 'react-hot-toast';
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
  nearbyLandmark?: string;
  address: string;
  baseRent: number;
  totalFloors: number;
  totalRooms: number;
  description: string;
}

const AMENITY_OPTIONS = [
  'WiFi Internet',
  'Generator Backup',
  'Air Conditioning',
  'Three-Time Meal',
  'Attached Bathroom',
  'Balcony',
  'CCTV Security',
  'Campus Bus Stoppage',
  'Walking Distance to Campus',
  'Elevator (Lift)',
  'Refrigerator Access',
  'Daily Cleaning',
];

export const AddPropertyPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const [step, setStep] = React.useState(1);
  const [submitting, setSubmitting] = React.useState(false);
  const [selectedAmenities, setSelectedAmenities] = React.useState<string[]>([
    'WiFi Internet',
    'Generator Backup',
  ]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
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
        description: data.description || `${data.title} located in ${data.area}, ${data.city} (${data.division} Division).${landmarkNote} Verified student accommodation with premium facilities.`,
        propertyType: data.propertyType === 'Hostel' ? 0 : data.propertyType === 'Mess' ? 1 : data.propertyType === 'Apartment' ? 2 : 3,
        genderTarget: data.genderTarget === 'Male' ? 0 : data.genderTarget === 'Female' ? 1 : 2,
        rentalTarget: data.rentalTarget === 'PerSeat' ? 0 : data.rentalTarget === 'PerRoom' ? 1 : 2,
        address: data.address,
        area: data.area,
        city: data.city,
        baseRent: Number(data.baseRent),
        totalFloors: Number(data.totalFloors),
        totalRooms: Number(data.totalRooms),
        amenities: selectedAmenities,
        coverImageUrl: 'https://images.unsplash.com/photo-1555854877-bab0e564b8d5?w=800&q=70',
      };
      await apiClient.post(`/client/properties?ownerId=${user.id}`, payload);
      toast.success('Property created successfully! Submitted to Supabase.');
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
                  placeholder="e.g. Binodpur, Ashulia, GEC, Dhanmondi"
                  {...register('area', { required: 'Area is required' })}
                />
                <Input
                  label="Nearby University / Landmark (Optional)"
                  placeholder="e.g. 3 mins from DIU Smart City / RU Gate"
                  {...register('nearbyLandmark')}
                />
              </div>

              <Input
                label="Full Physical Address"
                placeholder="e.g. House 14, Road 8/A, Block C / Beside University Bus Stoppage"
                {...register('address', { required: 'Address is required' })}
              />

              <div className="flex justify-end pt-4">
                <Button type="button" onClick={() => setStep(2)}>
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

              <div className="rounded-xl border border-teal-100 bg-teal-50/70 p-4 text-xs text-teal-800 space-y-1">
                <p className="font-semibold">💡 Granular Bed Configuration Notice</p>
                <p>
                  StaySpace automatically scaffolds individual Seat records (Bed A, Bed B, Bed C) for
                  each room. You can visually inspect and toggle individual vacancy in the Unit Matrix.
                </p>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-slate-700">Detailed Description</label>
                <textarea
                  rows={4}
                  className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                  placeholder="Describe your property, nearby universities (e.g. DIU, DU, NSU), transport options, meal policies, and house rules..."
                  {...register('description')}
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

              {/* Photo Upload Box */}
              <div>
                <label className="text-sm font-medium text-slate-700 block mb-2">Upload Property Photos</label>
                <div className="border-2 border-dashed border-slate-200 rounded-2xl p-8 text-center bg-slate-50/50 hover:bg-slate-50 transition-colors cursor-pointer">
                  <Upload className="h-8 w-8 text-slate-400 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-700">Drag & drop photos or browse</p>
                  <p className="text-xs text-slate-400 mt-1">High-quality photos increase booking inquiries by 300%</p>
                </div>
              </div>

              <div className="flex justify-between pt-4 border-t border-slate-100">
                <Button type="button" variant="secondary" onClick={() => setStep(2)}>
                  <ArrowLeft className="h-4 w-4" /> Back
                </Button>
                <Button type="submit" variant="primary" size="lg" disabled={submitting}>
                  {submitting ? 'Submitting to Supabase...' : 'Submit & Publish Property'}
                </Button>
              </div>
            </CardBody>
          </Card>
        )}
      </form>
    </div>
  );
};

