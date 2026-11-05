import React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2 } from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

const schema = z.object({
  fullName: z.string().min(3, 'Full name required'),
  email: z.string().email('Enter a valid email'),
  phone: z.string().min(11, 'Enter a valid phone number'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  confirmPassword: z.string(),
  role: z.enum(['Seeker', 'Owner']),
}).refine((d) => d.password === d.confirmPassword, {
  path: ['confirmPassword'],
  message: 'Passwords do not match',
});

type FormData = z.infer<typeof schema>;

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultRole = searchParams.get('role') === 'owner' ? 'Owner' : 'Seeker';

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(schema),
    defaultValues: { role: defaultRole },
  });

  const selectedRole = watch('role');

  const onSubmit = async (data: FormData) => {
    try {
      await apiClient.post('/client/auth/register', data);
      toast.success('Account created! Please log in.');
      navigate('/login');
    } catch {
      toast.error('Registration failed. Email may already be in use.');
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-slate-900 via-teal-900 to-teal-700 items-center justify-center p-16 relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(20,184,166,0.15),_transparent)]" />
        <div className="relative text-center max-w-sm">
          <div className="flex items-center justify-center gap-3 mb-8">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/10 backdrop-blur border border-white/20">
              <Building2 className="h-8 w-8 text-white" />
            </div>
            <span className="text-3xl font-extrabold text-white">Stay<span className="text-teal-300">Space</span></span>
          </div>
          <h2 className="text-2xl font-bold text-white mb-3">Join StaySpace Today</h2>
          <p className="text-teal-100 leading-relaxed text-sm">
            Whether you're searching for the perfect accommodation or managing your rental properties, StaySpace gives you everything you need in one platform.
          </p>
          <div className="mt-10 space-y-4">
            {['Real-time room & seat availability', 'Online & cash rent payments', 'Digital rental agreements', 'Maintenance complaint tracking'].map((feature) => (
              <div key={feature} className="flex items-center gap-3 text-sm text-left">
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-500/20">
                  <span className="text-teal-300 text-xs">✓</span>
                </div>
                <span className="text-teal-100">{feature}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 bg-white overflow-y-auto">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-slate-800">Create Your Account</h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Already have an account?{' '}
              <Link to="/login" className="font-medium text-teal-600 hover:underline">Sign in</Link>
            </p>
          </div>

          {/* Role toggle */}
          <div className="mb-6 flex rounded-xl bg-slate-100 p-1">
            {(['Seeker', 'Owner'] as const).map((role) => (
              <label key={role} className="flex-1">
                <input type="radio" value={role} className="sr-only" {...register('role')} />
                <div
                  className={`cursor-pointer rounded-lg py-2.5 text-center text-sm font-medium transition-all ${
                    selectedRole === role
                      ? 'bg-white text-teal-700 shadow-sm'
                      : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {role === 'Seeker' ? '🔍 I\'m looking for a room' : '🏠 I own a property'}
                </div>
              </label>
            ))}
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
            <Input label="Full Name" placeholder="Your full name" error={errors.fullName?.message} {...register('fullName')} />
            <Input label="Email Address" type="email" placeholder="you@example.com" error={errors.email?.message} {...register('email')} />
            <Input label="Phone Number" type="tel" placeholder="01XXXXXXXXX" error={errors.phone?.message} {...register('phone')} />
            <Input label="Password" type="password" placeholder="Min. 8 characters" error={errors.password?.message} {...register('password')} />
            <Input label="Confirm Password" type="password" placeholder="Repeat password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />

            <Button type="submit" className="w-full mt-2" size="lg" loading={isSubmitting}>
              {selectedRole === 'Owner' ? 'Register as Property Owner' : 'Create Account'}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-slate-400">
            By registering, you agree to our{' '}
            <a href="#" className="text-teal-600 hover:underline">Terms of Service</a>{' '}
            and{' '}
            <a href="#" className="text-teal-600 hover:underline">Privacy Policy</a>.
          </p>
        </div>
      </div>
    </div>
  );
};

