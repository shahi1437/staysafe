import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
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
  AlertCircle,
  Home,
} from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PreferencesBar } from '../../components/ui/PreferencesBar';
import { Auth3DVisual } from './components/Auth3DVisual';

const loginSchema = z.object({
  email: z.string().email('Enter a valid email / সঠিক ইমেইল দিন'),
  password: z.string().min(6, 'Password must be at least 6 characters / পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে'),
});

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters / পূর্ণ নাম লিখুন'),
  email: z.string().trim().email('Enter a valid email address / সঠিক ইমেইল দিন'),
  phone: z
    .string()
    .trim()
    .min(10, 'Mobile number must be at least 10 digits (e.g. 017XXXXXXXX) / সঠিক মোবাইল নম্বর দিন'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters / পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে'),
  role: z.enum(['Seeker', 'Tenant', 'Owner', 'Police']),
  badgeNumber: z.string().optional(),
  thanaName: z.string().optional(),
});

type LoginFormData = z.infer<typeof loginSchema>;
type RegisterFormData = z.infer<typeof registerSchema>;

interface LoginPageProps {
  defaultTab?: 'signin' | 'register';
}

const extractServerError = (err: any, fallback: string): string => {
  const data = err?.response?.data;
  if (Array.isArray(data?.errors) && data.errors.length > 0) return data.errors[0];
  if (Array.isArray(data?.Errors) && data.Errors.length > 0) return data.Errors[0];
  return data?.message || data?.Message || fallback;
};

const roleHomeRoute = (role?: string): string => {
  if (role === 'Police') return '/portal/police';
  if (role === 'Owner') return '/portal/owner';
  if (role === 'Tenant') return '/portal/tenant';
  return '/search';
};

const normalizeRoleParam = (raw: string | null): 'Seeker' | 'Tenant' | 'Owner' | 'Police' | null => {
  const r = raw?.trim().toLowerCase();
  if (r === 'owner' || r === 'landlord') return 'Owner';
  if (r === 'tenant') return 'Tenant';
  if (r === 'police') return 'Police';
  if (r === 'seeker') return 'Seeker';
  return null;
};

export const LoginPage: React.FC<LoginPageProps> = ({ defaultTab }) => {
  const { setAuth } = useAuthStore();
  const { lang, t } = useI18nStore();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab =
    defaultTab ?? (searchParams.get('tab') === 'register' ? 'register' : 'signin');
  const initialRole = normalizeRoleParam(searchParams.get('role')) ?? 'Seeker';

  const [tab, setTab] = useState<'signin' | 'register'>(initialTab);
  const [showPass, setShowPass] = useState(false);
  const [selectedRole, setSelectedRole] = useState<'Seeker' | 'Tenant' | 'Owner' | 'Police'>(initialRole);
  const [serverError, setServerError] = useState<string | null>(null);

  useEffect(() => {
    const qTab = searchParams.get('tab');
    if (qTab === 'register' || defaultTab === 'register') {
      setTab('register');
    } else if (qTab === 'signin') {
      setTab('signin');
    }
    setServerError(null);
  }, [defaultTab, searchParams]);

  const switchTab = (next: 'signin' | 'register') => {
    setTab(next);
    setServerError(null);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', next);
    setSearchParams(nextParams, { replace: true });
  };

  const {
    register: registerLogin,
    handleSubmit: handleSubmitLogin,
    setValue: setLoginValue,
    formState: { errors: loginErrors, isSubmitting: isLoginSubmitting },
  } = useForm<LoginFormData>({ resolver: zodResolver(loginSchema) });

  const {
    register: registerReg,
    handleSubmit: handleSubmitReg,
    setValue: setRegValue,
    formState: { errors: regErrors, isSubmitting: isRegSubmitting },
  } = useForm<RegisterFormData>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: initialRole },
  });

  useEffect(() => {
    const qRole = normalizeRoleParam(searchParams.get('role'));
    if (qRole) {
      setSelectedRole(qRole);
      setRegValue('role', qRole);
    }
  }, [searchParams, setRegValue]);

  const onLoginSubmit = async (data: LoginFormData) => {
    setServerError(null);
    try {
      const res = await apiClient.post('/client/auth/login', {
        email: data.email.trim(),
        password: data.password,
      });
      const loggedUser = res.data.data.user;
      setAuth(loggedUser, res.data.data.token);
      toast.success(lang === 'bn' ? 'সফলভাবে লগইন হয়েছে!' : 'Welcome back!');
      const redirectParam = searchParams.get('redirect');
      navigate(redirectParam || roleHomeRoute(loggedUser.role));
    } catch (err: any) {
      const msg = extractServerError(
        err,
        lang === 'bn' ? 'ভুল ইমেইল বা পাসওয়ার্ড অথবা সার্ভার সংযোগ বিচ্ছিন্ন।' : 'Invalid email or password.',
      );
      setServerError(msg);
      toast.error(msg);
    }
  };

  const onRegisterSubmit = async (data: RegisterFormData) => {
    setServerError(null);
    try {
      const payload = {
        fullName: data.fullName.trim(),
        email: data.email.trim(),
        phone: data.phone.trim(),
        password: data.password,
        role: selectedRole,
        badgeNumber: data.badgeNumber?.trim() || undefined,
        thanaName: data.thanaName?.trim() || undefined,
      };
      const res = await apiClient.post('/client/auth/register', payload);
      const loggedUser = res.data.data.user;
      setAuth(loggedUser, res.data.data.token);
      toast.success(
        lang === 'bn'
          ? 'নতুন অ্যাকাউন্ট তৈরি এবং সাইন ইন সম্পন্ন হয়েছে!'
          : 'Account registered and signed in!',
      );
      navigate(roleHomeRoute(loggedUser.role));
    } catch (err: any) {
      const msg = extractServerError(
        err,
        lang === 'bn' ? 'রেজিস্ট্রেশন ব্যর্থ হয়েছে। তথ্য পুনরায় যাচাই করুন।' : 'Registration failed. Please verify your details.',
      );
      setServerError(msg);
      toast.error(msg);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Left 3D Animated Visual Panel */}
      <div className="hidden lg:block lg:w-1/2 min-h-screen">
        <Auth3DVisual />
      </div>

      {/* Right Form Panel */}
      <div className="flex-1 flex flex-col items-center justify-center p-5 sm:p-8 lg:p-10 overflow-y-auto">
        {/* Top Utility Bar: Home + Language & Theme Controls */}
        <div className="w-full max-w-md mb-4 flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:border-teal-300"
          >
            <Home className="h-3.5 w-3.5 text-teal-600" />
            {lang === 'bn' ? 'হোমপেজ' : 'Home'}
          </Link>
          <PreferencesBar />
        </div>

        <div className="w-full max-w-md bg-white rounded-3xl p-6 sm:p-8 border border-slate-100 shadow-xl shadow-slate-200/50">
          {/* Tab Selector */}
          <div className="flex rounded-2xl bg-slate-100 p-1 mb-6 border border-slate-200/60">
            <button
              type="button"
              onClick={() => switchTab('signin')}
              className={`flex-1 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all ${
                tab === 'signin'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'bn' ? '🔑 সাইন ইন' : '🔑 Sign In'}
            </button>
            <button
              type="button"
              onClick={() => switchTab('register')}
              className={`flex-1 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all ${
                tab === 'register'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {lang === 'bn' ? '📝 নতুন অ্যাকাউন্ট' : '📝 Create Account'}
            </button>
          </div>

          {serverError && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{serverError}</span>
            </div>
          )}

          {tab === 'signin' ? (
            <div>
              <div className="mb-5">
                <h1 className="text-2xl font-black text-slate-800">
                  {t('auth.signInTitle', 'আপনার অ্যাকাউন্টে সাইন ইন করুন')}
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  {lang === 'bn'
                    ? 'আপনার মেস, সিট বুকিং বা রেন্টাল পোর্টাল অ্যাক্সেস করতে লগইন করুন।'
                    : 'Sign in to access your role-specific accommodation workspace.'}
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

              <p className="mt-4 text-center text-xs text-slate-500">
                {lang === 'bn' ? 'অ্যাকাউন্ট নেই?' : "Don't have an account?"}{' '}
                <button
                  type="button"
                  onClick={() => switchTab('register')}
                  className="font-bold text-teal-600 hover:underline"
                >
                  {lang === 'bn' ? 'নতুন অ্যাকাউন্ট খুলুন →' : 'Create a new account →'}
                </button>
              </p>

              {/* Quick Demo Credentials Bar */}
              <div className="mt-5 rounded-2xl bg-teal-50/70 border border-teal-200/80 p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-teal-900 flex items-center gap-1">
                    <Sparkles className="h-3 w-3 text-teal-600" />
                    {lang === 'bn' ? 'দ্রুত টেস্ট ডেমো একাউন্ট (অটো-ফিল)' : 'Quick Demo Auto-Fill (Evaluation)'}
                  </span>
                  <span className="text-[10px] bg-teal-200/60 text-teal-800 px-2 py-0.5 rounded-full font-semibold">
                    Demo
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setLoginValue('email', 'karim@stayspace.com');
                      setLoginValue('password', 'Owner@12345');
                      toast('Owner demo filled — click Sign In.');
                    }}
                    className="flex flex-col items-center justify-center rounded-xl bg-white p-2.5 text-center border border-teal-200 shadow-2xs hover:border-teal-500 transition-all text-xs"
                  >
                    <Building className="h-4 w-4 text-teal-600 mb-1" />
                    <span className="font-bold text-slate-800">Owner</span>
                    <span className="text-[10px] text-teal-600">Karim</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLoginValue('email', 'shahi@diu.edu.bd');
                      setLoginValue('password', 'Tenant@12345');
                      toast('Tenant demo filled — click Sign In.');
                    }}
                    className="flex flex-col items-center justify-center rounded-xl bg-white p-2.5 text-center border border-teal-200 shadow-2xs hover:border-teal-500 transition-all text-xs"
                  >
                    <UserCheck className="h-4 w-4 text-teal-600 mb-1" />
                    <span className="font-bold text-slate-800">Tenant</span>
                    <span className="text-[10px] text-teal-600">Shahi</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLoginValue('email', 'tanvir@diu.edu.bd');
                      setLoginValue('password', 'Seeker@12345');
                      toast('Seeker demo filled — click Sign In.');
                    }}
                    className="flex flex-col items-center justify-center rounded-xl bg-white p-2.5 text-center border border-teal-200 shadow-2xs hover:border-teal-500 transition-all text-xs"
                  >
                    <GraduationCap className="h-4 w-4 text-teal-600 mb-1" />
                    <span className="font-bold text-slate-800">Seeker</span>
                    <span className="text-[10px] text-teal-600">Tanvir</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setLoginValue('email', 'inspector.rafiq@dmp.gov.bd');
                      setLoginValue('password', 'Police@12345');
                      toast('Police demo filled — click Sign In.');
                    }}
                    className="flex flex-col items-center justify-center rounded-xl bg-white p-2.5 text-center border border-indigo-200 shadow-2xs hover:border-indigo-500 transition-all text-xs"
                  >
                    <Shield className="h-4 w-4 text-indigo-600 mb-1" />
                    <span className="font-bold text-slate-800">Police</span>
                    <span className="text-[10px] text-indigo-600">SI Rafiq</span>
                  </button>
                </div>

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
                    Open Admin Portal <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            </div>
          ) : (
            <div>
              <div className="mb-5">
                <h1 className="text-2xl font-black text-slate-800">
                  {t('auth.registerTitle', 'নতুন অ্যাকাউন্ট তৈরি করুন')}
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  {lang === 'bn'
                    ? 'আপনার ভূমিকা নির্বাচন করে ১ মিনিটে নতুন অ্যাকাউন্ট খুলুন এবং সাথে সাথে ব্যবহার করুন।'
                    : 'Choose your account role and start right away — no pre-defined account needed.'}
                </p>
              </div>

              {/* Role Selection Cards */}
              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  {lang === 'bn' ? 'আপনি কোন ভূমিকায় অ্যাকাউন্ট খুলতে চান?' : 'Select Account Role:'}
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { id: 'Seeker', label: 'Seeker', sub: lang === 'bn' ? 'বাসা সন্ধানী' : 'Looking for room', icon: GraduationCap },
                    { id: 'Tenant', label: 'Tenant', sub: lang === 'bn' ? 'ভাড়াটিয়া' : 'Resident tenant', icon: UserCheck },
                    { id: 'Owner', label: 'Owner', sub: lang === 'bn' ? 'বাড়ি/মেস মালিক' : 'Hostel / landlord', icon: Building },
                    { id: 'Police', label: 'Police', sub: lang === 'bn' ? 'পুলিশ যাচাই' : 'Police verify', icon: Shield },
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
                        className={`flex flex-col items-center justify-center p-2.5 rounded-2xl border text-center transition-all ${
                          isSelected
                            ? 'bg-teal-50 border-teal-600 text-teal-800 shadow-xs ring-1 ring-teal-600'
                            : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                        }`}
                      >
                        <Icon className={`h-4 w-4 mb-1 ${isSelected ? 'text-teal-600' : 'text-slate-400'}`} />
                        <span className="text-xs font-bold">{r.label}</span>
                        <span className="text-[10px] text-slate-500 leading-tight mt-0.5">{r.sub}</span>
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
                  placeholder="you@example.com"
                  error={regErrors.email?.message}
                  {...registerReg('email')}
                />

                <Input
                  label={lang === 'bn' ? 'মোবাইল নম্বর (১১ ডিজিট)' : 'Mobile Number (11 digits)'}
                  type="tel"
                  placeholder="01712345678"
                  error={regErrors.phone?.message}
                  {...registerReg('phone')}
                />

                {selectedRole === 'Police' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3">
                    <Input
                      label="Police Badge / BP No."
                      placeholder="e.g. DMP-SI-9012"
                      {...registerReg('badgeNumber')}
                    />
                    <Input
                      label="Thana / Station"
                      placeholder="e.g. Dhanmondi Model Thana"
                      {...registerReg('thanaName')}
                    />
                  </div>
                )}

                <Input
                  label={lang === 'bn' ? 'পাসওয়ার্ড (সর্বনিম্ন ৬ অক্ষর)' : 'Password (min 6 characters)'}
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
                  {t('auth.registerBtn', 'নতুন অ্যাকাউন্ট তৈরি করুন')}
                </Button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
