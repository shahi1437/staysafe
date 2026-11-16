import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Eye,
  EyeOff,
  UserCheck,
  Building,
  GraduationCap,
  Sparkles,
  Shield,
  ExternalLink,
} from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Auth3DVisual } from './components/Auth3DVisual';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email / সঠিক ইমেইল দিন'),
  password: z.string().min(6, 'Password must be at least 6 characters / পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে'),
});

const registerSchema = z.object({
  fullName: z.string().min(2, 'Name is required / নাম আবশ্যক'),
  email: z.string().email('Valid email required / সঠিক ইমেইল দিন'),
  phone: z.string().min(11, 'Valid phone required / মোবাইল নম্বর দিন'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['Seeker', 'Tenant', 'Owner']),
});

type LoginFormData = z.infer<typeof loginSchema>;
type RegisterFormData = z.infer<typeof registerSchema>;

export const LoginPage: React.FC = () => {
  const { setAuth } = useAuthStore();
  const { lang, t } = useI18nStore();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<'signin' | 'register'>('signin');
  const [showPass, setShowPass] = useState(false);
  const [selectedRole, setSelectedRole] = useState<'Seeker' | 'Tenant' | 'Owner'>('Seeker');

  // Sign In Form
  const {
    register: registerLogin,
    handleSubmit: handleSubmitLogin,
    setValue: setLoginValue,
    formState: { errors: loginErrors, isSubmitting: isLoginSubmitting },
  } = useForm<LoginFormData>({ resolver: zodResolver(loginSchema) });

  // Register Form
  const {
    register: registerReg,
    handleSubmit: handleSubmitReg,
    setValue: setRegValue,
    formState: { errors: regErrors, isSubmitting: isRegSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'Seeker' },
  });

  const onLoginSubmit = async (data: LoginFormData) => {
    try {
      const res = await apiClient.post('/client/auth/login', data);
      setAuth(res.data.data.user, res.data.data.token);
      toast.success(lang === 'bn' ? 'সফলভাবে লগইন হয়েছে!' : 'Welcome back!');
      const redirect = searchParams.get('redirect') ?? '/';
      navigate(redirect);
    } catch {
      toast.error(lang === 'bn' ? 'ভুল ইমেইল বা পাসওয়ার্ড।' : 'Invalid email or password.');
    }
  };

  const onRegisterSubmit = async (data: RegisterFormData) => {
    try {
      data.role = selectedRole;
      const res = await apiClient.post('/client/auth/register', data);
      setAuth(res.data.data.user, res.data.data.token);
      toast.success(lang === 'bn' ? 'রেজিস্ট্রেশন সফল হয়েছে!' : 'Account registered successfully!');
      navigate('/');
    } catch (err: any) {
      toast.error(err.response?.data?.message || (lang === 'bn' ? 'রেজিস্ট্রেশন ব্যর্থ হয়েছে।' : 'Registration failed.'));
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Left 3D Animated Visual Panel */}
      <div className="hidden lg:block lg:w-1/2 min-h-screen">
        <Auth3DVisual />
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 flex flex-col items-center justify-center p-6 sm:p-10 lg:p-12 overflow-y-auto">
        <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-xl shadow-slate-200/50">
          {/* Tab Selector */}
          <div className="flex rounded-2xl bg-slate-100 p-1 mb-6 border border-slate-200/60">
            <button
              type="button"
              onClick={() => setTab('signin')}
              className={`flex-1 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all ${
                tab === 'signin'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {lang === 'bn' ? '🔑 সাইন ইন' : '🔑 Sign In'}
            </button>
            <button
              type="button"
              onClick={() => setTab('register')}
              className={`flex-1 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all ${
                tab === 'register'
                  ? 'bg-white text-teal-700 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {lang === 'bn' ? '📝 নতুন অ্যাকাউন্ট' : '📝 Register'}
            </button>
          </div>

          {tab === 'signin' ? (
            <div>
              <div className="mb-6">
                <h1 className="text-2xl font-black text-slate-800">
                  {t('auth.signInTitle', 'আপনার অ্যাকাউন্টে সাইন ইন করুন')}
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  {lang === 'bn'
                    ? 'আপনার মেস, সিট বুকিং বা রেন্টাল পোর্টাল অ্যাক্সেস করতে লগইন করুন।'
                    : 'Sign in to manage bookings, digital agreements, and rent payments.'}
                </p>
              </div>

              <form onSubmit={handleSubmitLogin(onLoginSubmit)} className="space-y-4">
                <Input
                  label={t('auth.email', 'ইমেইল অ্যাড্রেস')}
                  type="email"
                  placeholder="you@example.com"
                  error={loginErrors.email?.message}
                  {...registerLogin('email')}
                />

                <Input
                  label={t('auth.password', 'পাসওয়ার্ড')}
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  error={loginErrors.password?.message}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPass((p) => !p)}
                      className="hover:text-teal-600 transition-colors"
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  {...registerLogin('password')}
                />

                <Button type="submit" className="w-full mt-2" size="lg" loading={isLoginSubmitting}>
                  {t('auth.signInBtn', 'সাইন ইন করুন')}
                </Button>
              </form>

              {/* Quick Demo Credentials Bar for Testing & Evaluation */}
              <div className="mt-6 rounded-2xl bg-teal-50/70 border border-teal-200/80 p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-900 flex items-center gap-1">
                    <Sparkles className="h-3 w-3 text-teal-600" />
                    {lang === 'bn' ? '১-ক্লিক ডেমো একাউন্ট (সুপাবেজ লাইভ)' : '1-Click Demo Accounts (Supabase Live)'}
                  </span>
                  <span className="text-[10px] bg-teal-200/60 text-teal-800 px-2 py-0.5 rounded-full font-semibold">
                    Test Mode
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginValue('email', 'karim@stayspace.com');
                      setLoginValue('password', 'Owner@12345');
                    }}
                    className="flex flex-col items-center justify-center rounded-xl bg-white p-2.5 text-center border border-teal-200 shadow-2xs hover:border-teal-500 hover:bg-teal-50 transition-all text-xs"
                  >
                    <Building className="h-4 w-4 text-teal-600 mb-1" />
                    <span className="font-bold text-slate-800">Owner</span>
                    <span className="text-[10px] text-teal-600">Karim Uddin</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLoginValue('email', 'shahi@diu.edu.bd');
                      setLoginValue('password', 'Tenant@12345');
                    }}
                    className="flex flex-col items-center justify-center rounded-xl bg-white p-2.5 text-center border border-teal-200 shadow-2xs hover:border-teal-500 hover:bg-teal-50 transition-all text-xs"
                  >
                    <UserCheck className="h-4 w-4 text-teal-600 mb-1" />
                    <span className="font-bold text-slate-800">Tenant</span>
                    <span className="text-[10px] text-teal-600">Shahi (DIU)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLoginValue('email', 'tanvir@diu.edu.bd');
                      setLoginValue('password', 'Seeker@12345');
                    }}
                    className="flex flex-col items-center justify-center rounded-xl bg-white p-2.5 text-center border border-teal-200 shadow-2xs hover:border-teal-500 hover:bg-teal-50 transition-all text-xs"
                  >
                    <GraduationCap className="h-4 w-4 text-teal-600 mb-1" />
                    <span className="font-bold text-slate-800">Seeker</span>
                    <span className="text-[10px] text-teal-600">Tanvir Hossain</span>
                  </button>
                </div>

                {/* Admin Portal Direct Link */}
                <div className="mt-3 pt-2.5 border-t border-teal-200/60 flex items-center justify-between text-[11px]">
                  <span className="text-slate-600 flex items-center gap-1 font-medium">
                    <Shield className="h-3 w-3 text-indigo-600" />
                    {lang === 'bn' ? 'সুপার অ্যাডমিন পোর্টাল:' : 'Super Admin Portal:'}
                  </span>
                  <a
                    href="https://staysafe-4ux1.vercel.app/admin/login"
                    target="_blank"
                    rel="noreferrer"
                    className="font-bold text-indigo-700 hover:underline flex items-center gap-1"
                  >
                    admin@stayspace.com <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-6">
                <h1 className="text-2xl font-black text-slate-800">
                  {t('auth.registerTitle', 'নতুন অ্যাকাউন্ট তৈরি করুন')}
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  {lang === 'bn'
                    ? 'আপনার ভূমিকা নির্বাচন করে ১ মিনিটে ফ্রি অ্যাকাউন্ট খুলুন।'
                    : 'Choose your role to get started on StaySpace in under a minute.'}
                </p>
              </div>

              {/* Role Selection Cards */}
              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  {lang === 'bn' ? 'আপনি কোন অ্যাকাউন্টে যুক্ত হতে চান?' : 'Select Your Account Type:'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'Seeker', label: 'Seeker', sub: 'ছাত্র/সন্ধানী', icon: GraduationCap },
                    { id: 'Tenant', label: 'Tenant', sub: 'ভাড়াটিয়া', icon: UserCheck },
                    { id: 'Owner', label: 'Owner', sub: 'মেস মালিক', icon: Building },
                  ].map((r) => {
                    const Icon = r.icon;
                    const isSelected = selectedRole === r.id;
                    return (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => {
                          setSelectedRole(r.id as any);
                          setRegValue('role', r.id as any);
                        }}
                        className={`flex flex-col items-center justify-center p-3 rounded-2xl border text-center transition-all ${
                          isSelected
                            ? 'bg-teal-50 border-teal-600 text-teal-800 shadow-xs ring-1 ring-teal-600'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <Icon className={`h-5 w-5 mb-1 ${isSelected ? 'text-teal-600' : 'text-slate-400'}`} />
                        <span className="text-xs font-bold">{r.label}</span>
                        <span className="text-[10px] text-slate-400">{r.sub}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <form onSubmit={handleSubmitReg(onRegisterSubmit)} className="space-y-3.5">
                <Input
                  label={lang === 'bn' ? 'পূর্ণ নাম' : 'Full Name'}
                  type="text"
                  placeholder={lang === 'bn' ? 'যেমন: মোহাম্মদ রহিম' : 'e.g. Mohammad Rahim'}
                  error={regErrors.fullName?.message}
                  {...registerReg('fullName')}
                />

                <Input
                  label={t('auth.email', 'ইমেইল অ্যাড্রেস')}
                  type="email"
                  placeholder="rahim@example.com"
                  error={regErrors.email?.message}
                  {...registerReg('email')}
                />

                <Input
                  label={lang === 'bn' ? 'মোবাইল নম্বর' : 'Phone Number'}
                  type="tel"
                  placeholder="017XXXXXXXX"
                  error={regErrors.phone?.message}
                  {...registerReg('phone')}
                />

                <Input
                  label={t('auth.password', 'পাসওয়ার্ড')}
                  type={showPass ? 'text' : 'password'}
                  placeholder="••••••••"
                  error={regErrors.password?.message}
                  rightElement={
                    <button
                      type="button"
                      onClick={() => setShowPass((p) => !p)}
                      className="hover:text-teal-600 transition-colors"
                    >
                      {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  }
                  {...registerReg('password')}
                />

                <Button type="submit" className="w-full mt-2" size="lg" loading={isRegSubmitting}>
                  {t('auth.registerBtn', 'রেজিস্টার করুন')}
                </Button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
