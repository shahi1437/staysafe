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
  Compass,
  AlertCircle,
  Home,
  LogIn,
  UserPlus,
  KeyRound,
  MailCheck,
  ArrowLeft,
} from 'lucide-react';
import toast from 'react-hot-toast';
import apiClient from '../../lib/apiClient';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { PreferencesBar } from '../../components/ui/PreferencesBar';
import { Auth3DVisual } from './components/Auth3DVisual';
import { DemoLoginPanel } from './components/DemoLoginPanel';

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
  role: z.enum(['Seeker', 'Tenant', 'Owner']),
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
  if (role === 'Owner') return '/portal/owner';
  if (role === 'Tenant') return '/portal/tenant';
  return '/search';
};

const normalizeRoleParam = (raw: string | null): 'Seeker' | 'Tenant' | 'Owner' | null => {
  const r = raw?.trim().toLowerCase();
  if (r === 'owner' || r === 'landlord') return 'Owner';
  if (r === 'tenant') return 'Tenant';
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
  const [authView, setAuthView] = useState<'form' | 'verify-otp' | 'forgot'>('form');
  const [showPass, setShowPass] = useState(false);
  const [selectedRole, setSelectedRole] = useState<'Seeker' | 'Tenant' | 'Owner'>(initialRole);
  const [serverError, setServerError] = useState<string | null>(null);

  // Email OTP Verification state
  const [pendingEmail, setPendingEmail] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);
  const [otpBusy, setOtpBusy] = useState(false);

  // Forgot Password state
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotStage, setForgotStage] = useState<'email' | 'reset'>('email');
  const [forgotOtp, setForgotOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [forgotPreview, setForgotPreview] = useState<string | null>(null);
  const [forgotBusy, setForgotBusy] = useState(false);

  useEffect(() => {
    const qTab = searchParams.get('tab');
    if (qTab === 'register' || defaultTab === 'register') {
      setTab('register');
    } else if (qTab === 'signin') {
      setTab('signin');
    }
    setAuthView('form');
    setServerError(null);
  }, [defaultTab, searchParams]);

  const switchTab = (next: 'signin' | 'register') => {
    setTab(next);
    setAuthView('form');
    setServerError(null);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.set('tab', next);
    setSearchParams(nextParams, { replace: true });
  };

  const {
    register: registerLogin,
    handleSubmit: handleSubmitLogin,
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
      if (msg.toLowerCase().includes('not verified')) {
        setPendingEmail(data.email.trim());
      }
    }
  };

  const handleDemoSignedIn = (user: any, token: string) => {
    setAuth(user, token);
    toast.success(lang === 'bn' ? 'ডেমো অ্যাকাউন্টে লগইন হয়েছে!' : 'Signed in to the demo account!');
    navigate(roleHomeRoute(user.role));
  };

  const handleDemoError = (err: unknown) => {
    const msg = extractServerError(err, lang === 'bn' ? 'ডেমো লগইন এখন কাজ করছে না।' : 'Demo login is not available right now.');
    setServerError(msg);
    toast.error(msg);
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
      };
      const res = await apiClient.post('/client/auth/register', payload);
      const authData = res.data?.data;
      if (authData?.requiresEmailVerification) {
        setPendingEmail(authData.user?.email || data.email.trim());
        setDevOtpPreview(authData.devOtpPreview || null);
        setOtpCode('');
        setAuthView('verify-otp');
        toast.success(
          authData.verificationHint ||
            (lang === 'bn' ? 'আপনার ইমেইলে ভেরিফিকেশন কোড পাঠানো হয়েছে!' : 'Verification code sent to your email!'),
        );
        return;
      }
      const loggedUser = authData.user;
      setAuth(loggedUser, authData.token);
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

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    try {
      setOtpBusy(true);
      const res = await apiClient.post('/client/auth/verify-email-otp', {
        email: pendingEmail.trim(),
        otpCode: otpCode.trim(),
      });
      const authData = res.data.data;
      setAuth(authData.user, authData.token);
      toast.success(lang === 'bn' ? 'ইমেইল ভেরিফাই ও সাইন ইন সম্পন্ন!' : 'Email verified and signed in!');
      navigate(roleHomeRoute(authData.user.role));
    } catch (err: any) {
      const msg = extractServerError(err, 'Invalid verification code.');
      setServerError(msg);
      toast.error(msg);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleResendOtp = async (targetEmail?: string) => {
    const emailToSend = (targetEmail ?? pendingEmail).trim();
    if (!emailToSend) return;
    setServerError(null);
    try {
      setOtpBusy(true);
      const res = await apiClient.post('/client/auth/resend-email-otp', { email: emailToSend });
      const data = res.data?.data;
      setDevOtpPreview(data?.devOtpPreview || null);
      setPendingEmail(emailToSend);
      setAuthView('verify-otp');
      toast.success(data?.message || 'Verification code resent!');
    } catch (err: any) {
      const msg = extractServerError(err, 'Could not resend code right now.');
      setServerError(msg);
      toast.error(msg);
    } finally {
      setOtpBusy(false);
    }
  };

  const handleSendForgotOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    try {
      setForgotBusy(true);
      const res = await apiClient.post('/client/auth/forgot-password', { email: forgotEmail.trim() });
      const data = res.data?.data;
      setForgotPreview(data?.devOtpPreview || null);
      setForgotStage('reset');
      toast.success(data?.message || 'If account exists, reset OTP has been sent.');
    } catch (err: any) {
      const msg = extractServerError(err, 'Could not dispatch reset OTP.');
      setServerError(msg);
      toast.error(msg);
    } finally {
      setForgotBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    try {
      setForgotBusy(true);
      await apiClient.post('/client/auth/reset-password', {
        email: forgotEmail.trim(),
        otpCode: forgotOtp.trim(),
        newPassword,
      });
      toast.success(lang === 'bn' ? 'পাসওয়ার্ড পরিবর্তন হয়েছে! এখন সাইন ইন করুন।' : 'Password reset! Please sign in now.');
      setAuthView('form');
      setTab('signin');
      setForgotStage('email');
      setForgotOtp('');
      setNewPassword('');
      setForgotPreview(null);
    } catch (err: any) {
      const msg = extractServerError(err, 'Could not reset password.');
      setServerError(msg);
      toast.error(msg);
    } finally {
      setForgotBusy(false);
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
              className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all ${
                tab === 'signin'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="h-4 w-4" />
              <span>{lang === 'bn' ? 'সাইন ইন' : 'Sign In'}</span>
            </button>
            <button
              type="button"
              onClick={() => switchTab('register')}
              className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 text-xs sm:text-sm font-bold rounded-xl transition-all ${
                tab === 'register'
                  ? 'bg-teal-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              <span>{lang === 'bn' ? 'নতুন অ্যাকাউন্ট' : 'Create Account'}</span>
            </button>
          </div>

          {serverError && (
            <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{serverError}</span>
              </div>
              {pendingEmail && authView === 'form' && serverError.toLowerCase().includes('not verified') && (
                <button
                  type="button"
                  onClick={() => handleResendOtp(pendingEmail)}
                  className="font-bold underline text-teal-700 block"
                >
                  {lang === 'bn' ? 'এখনই Email OTP ভেরিফাই করুন →' : 'Verify Email OTP Now →'}
                </button>
              )}
            </div>
          )}

          {authView === 'verify-otp' ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => setAuthView('form')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-teal-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back
              </button>
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-700 mb-3">
                  <MailCheck className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-black text-slate-800">
                  {lang === 'bn' ? 'ইমেইল ভেরিফিকেশন OTP দিন' : 'Verify Your Email'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {lang === 'bn'
                    ? `${pendingEmail}-এ পাঠানো ৬ সংখ্যার ভেরিফিকেশন কোড লিখুন।`
                    : `Enter the 6-digit verification code sent to ${pendingEmail}.`}
                </p>
              </div>

              {devOtpPreview && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
                  Sandbox OTP Preview (Brevo key pending): <strong className="font-mono text-sm">{devOtpPreview}</strong>
                </div>
              )}

              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <Input
                  label={lang === 'bn' ? '৬-ডিজিট ভেরিফিকেশন কোড' : '6-Digit OTP Code'}
                  type="text"
                  maxLength={6}
                  placeholder="123456"
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value)}
                  required
                />
                <Button type="submit" className="w-full" size="lg" loading={otpBusy}>
                  {lang === 'bn' ? 'ভেরিফাই ও সাইন ইন করুন' : 'Verify & Sign In'}
                </Button>
              </form>

              <div className="text-center">
                <button
                  type="button"
                  disabled={otpBusy}
                  onClick={() => handleResendOtp()}
                  className="text-xs font-bold text-teal-600 hover:underline"
                >
                  {lang === 'bn' ? 'নতুন কোড পাঠান' : 'Resend Verification Code'}
                </button>
              </div>
            </div>
          ) : authView === 'forgot' ? (
            <div className="space-y-4">
              <button
                type="button"
                onClick={() => {
                  setAuthView('form');
                  setForgotStage('email');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-teal-700"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to Sign In
              </button>
              <div>
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-700 mb-3">
                  <KeyRound className="h-6 w-6" />
                </div>
                <h2 className="text-xl font-black text-slate-800">
                  {lang === 'bn' ? 'পাসওয়ার্ড রিসেট করুন' : 'Reset Password via Email'}
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  {lang === 'bn'
                    ? 'আপনার রেজিস্টার্ড ইমেইলে ৬ সংখ্যার রিসেট কোড পাঠানো হবে।'
                    : 'We will send a 6-digit reset OTP to your verified email.'}
                </p>
              </div>

              {forgotStage === 'email' ? (
                <form onSubmit={handleSendForgotOtp} className="space-y-4">
                  <Input
                    label={t('auth.email', 'ইমেইল অ্যাড্রেস')}
                    type="email"
                    placeholder="you@example.com"
                    value={forgotEmail}
                    onChange={(e) => setForgotEmail(e.target.value)}
                    required
                  />
                  <Button type="submit" className="w-full" size="lg" loading={forgotBusy}>
                    {lang === 'bn' ? 'রিসেট OTP পাঠান' : 'Send Reset Code'}
                  </Button>
                </form>
              ) : (
                <form onSubmit={handleResetPassword} className="space-y-3.5">
                  {forgotPreview && (
                    <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-900">
                      Sandbox Reset OTP Preview: <strong className="font-mono text-sm">{forgotPreview}</strong>
                    </div>
                  )}
                  <Input
                    label="6-Digit Reset OTP"
                    type="text"
                    maxLength={6}
                    placeholder="123456"
                    value={forgotOtp}
                    onChange={(e) => setForgotOtp(e.target.value)}
                    required
                  />
                  <Input
                    label={lang === 'bn' ? 'নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)' : 'New Password (min 6 chars)'}
                    type="password"
                    placeholder="••••••••"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                  />
                  <Button type="submit" className="w-full" size="lg" loading={forgotBusy}>
                    {lang === 'bn' ? 'পাসওয়ার্ড আপডেট করুন' : 'Set New Password'}
                  </Button>
                </form>
              )}
            </div>
          ) : tab === 'signin' ? (
            <div>
              <div className="mb-5">
                <h1 className="text-2xl font-black text-slate-800">
                  {t('auth.signInTitle', 'আপনার অ্যাকাউন্টে সাইন ইন করুন')}
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  {lang === 'bn'
                    ? 'আপনার ফ্ল্যাট, বুকিং বা রেন্টাল পোর্টাল অ্যাক্সেস করতে লগইন করুন।'
                    : 'Sign in to access your residential booking or property management portal.'}
                </p>
              </div>

              <DemoLoginPanel mode="signin" onSignedIn={handleDemoSignedIn} onError={handleDemoError} />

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

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setServerError(null);
                      setAuthView('forgot');
                    }}
                    className="text-xs font-semibold text-teal-600 hover:underline"
                  >
                    {lang === 'bn' ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
                  </button>
                </div>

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

              <DemoLoginPanel mode="register" onSignedIn={handleDemoSignedIn} onError={handleDemoError} />

              {/* Role Selection Cards */}
              <div className="mb-4">
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  {lang === 'bn' ? 'আপনি কোন ভূমিকায় অ্যাকাউন্ট খুলতে চান?' : 'Select Account Role:'}
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'Seeker', label: 'Seeker', sub: lang === 'bn' ? 'বাসা সন্ধানী' : 'Looking for a home', icon: Compass },
                    { id: 'Tenant', label: 'Tenant', sub: lang === 'bn' ? 'ভাড়াটিয়া' : 'Resident tenant', icon: UserCheck },
                    { id: 'Owner', label: 'Owner', sub: lang === 'bn' ? 'বাড়ি/ফ্ল্যাট মালিক' : 'Flat, room or hostel', icon: Building },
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
