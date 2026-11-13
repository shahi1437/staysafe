import React from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Building2, Eye, EyeOff } from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';

const schema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type FormData = z.infer<typeof schema>;

export const LoginPage: React.FC = () => {
  const { setAuth } = useAuthStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [showPass, setShowPass] = React.useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({ resolver: zodResolver(schema) });

  const onSubmit = async (data: FormData) => {
    try {
      const res = await apiClient.post('/client/auth/login', data);
      setAuth(res.data.data.user, res.data.data.token);
      toast.success('Welcome back!');
      const redirect = searchParams.get('redirect') ?? '/';
      navigate(redirect);
    } catch {
      toast.error('Invalid email or password.');
    }
  };

  return (
    <div className="min-h-screen flex">
      {/* Left decorative panel */}
      <div className="hidden lg:flex lg:w-1/2 bg-gradient-to-br from-slate-900 via-slate-800 to-teal-900 items-center justify-center p-16 relative overflow-hidden">
        <div className="pointer-events-none absolute -top-24 -left-24 h-72 w-72 rounded-full bg-teal-500/10 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-64 w-64 rounded-full bg-teal-400/10 blur-3xl" />
        <div className="relative text-center">
          <div className="flex items-center justify-center gap-3 mb-8">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-teal-600">
              <Building2 className="h-8 w-8 text-white" />
            </div>
            <span className="text-3xl font-extrabold text-white">Stay<span className="text-teal-400">Space</span></span>
          </div>
          <p className="text-xl font-semibold text-white mb-3">Welcome Back</p>
          <p className="text-slate-400 max-w-sm leading-relaxed">
            Sign in to manage your bookings, pay rent, and access your accommodation portal.
          </p>
          <div className="mt-12 grid grid-cols-3 gap-6">
            {[{ n: '1,250+', l: 'Properties' }, { n: '3,800+', l: 'Tenants' }, { n: '৳2M+', l: 'Rent Collected' }].map((s) => (
              <div key={s.l} className="rounded-2xl border border-white/10 bg-white/5 p-5">
                <p className="text-2xl font-bold text-teal-400">{s.n}</p>
                <p className="text-xs text-slate-400 mt-1">{s.l}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Right form panel */}
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-12 bg-white">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <h1 className="text-2xl font-bold text-slate-800">Sign In to Your Account</h1>
            <p className="mt-1.5 text-sm text-slate-500">
              Don't have an account?{' '}
              <Link to="/register" className="font-medium text-teal-600 hover:underline">Register here</Link>
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
            <Input
              label="Email Address"
              type="email"
              placeholder="you@example.com"
              error={errors.email?.message}
              {...register('email')}
            />
            <Input
              label="Password"
              type={showPass ? 'text' : 'password'}
              placeholder="••••••••"
              error={errors.password?.message}
              rightElement={
                <button type="button" onClick={() => setShowPass((p) => !p)} className="hover:text-teal-600 transition-colors">
                  {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              }
              {...register('password')}
            />

            <div className="flex items-center justify-end">
              <Link to="/forgot-password" className="text-sm text-teal-600 hover:underline">Forgot password?</Link>
            </div>

            <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
              Sign In
            </Button>
          </form>

          {/* Quick Demo Credentials for Client / Evaluators */}
          <div className="mt-6 rounded-2xl bg-teal-50/60 border border-teal-100 p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-800 mb-2.5">
              🚀 1-Click Demo Accounts (Supabase Live)
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setValue('email', 'karim@stayspace.com');
                  setValue('password', 'Owner@12345');
                }}
                className="flex flex-col items-center justify-center rounded-xl bg-white p-2.5 text-center border border-teal-200/80 shadow-xs hover:border-teal-500 hover:bg-teal-50 transition-all text-xs"
              >
                <span className="font-bold text-slate-800">Owner</span>
                <span className="text-[10px] text-teal-600 mt-0.5">Karim Uddin</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setValue('email', 'shahi@diu.edu.bd');
                  setValue('password', 'Tenant@12345');
                }}
                className="flex flex-col items-center justify-center rounded-xl bg-white p-2.5 text-center border border-teal-200/80 shadow-xs hover:border-teal-500 hover:bg-teal-50 transition-all text-xs"
              >
                <span className="font-bold text-slate-800">Tenant</span>
                <span className="text-[10px] text-teal-600 mt-0.5">Shahi (Active)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setValue('email', 'tanvir@diu.edu.bd');
                  setValue('password', 'Seeker@12345');
                }}
                className="flex flex-col items-center justify-center rounded-xl bg-white p-2.5 text-center border border-teal-200/80 shadow-xs hover:border-teal-500 hover:bg-teal-50 transition-all text-xs"
              >
                <span className="font-bold text-slate-800">Seeker</span>
                <span className="text-[10px] text-teal-600 mt-0.5">Tanvir Hossain</span>
              </button>
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-slate-50 border border-slate-100 p-4 text-center text-sm text-slate-500">
            Are you a property owner?{' '}
            <Link to="/register?role=owner" className="font-medium text-teal-600 hover:underline">
              Register as Owner
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

