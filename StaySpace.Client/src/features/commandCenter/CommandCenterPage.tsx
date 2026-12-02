import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Building,
  UserCheck,
  GraduationCap,
  ArrowRight,
  Database,
  ExternalLink,
  Layers,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';
import { useI18nStore } from '../../store/i18nStore';
import apiClient from '../../lib/apiClient';
import toast from 'react-hot-toast';

export const CommandCenterPage: React.FC = () => {
  const { setAuth } = useAuthStore();
  const { lang } = useI18nStore();
  const navigate = useNavigate();

  const handleRoleSwitch = async (email: string, pass: string, targetPath: string, roleName: string) => {
    try {
      toast.loading(`Switching to ${roleName}...`, { id: 'switch' });
      const res = await apiClient.post('/client/auth/login', { email, password: pass });
      setAuth(res.data.data.user, res.data.data.token);
      toast.success(lang === 'bn' ? `${roleName} হিসেবে সফলভাবে প্রবেশ করেছেন!` : `Switched to ${roleName}!`, { id: 'switch' });
      navigate(targetPath);
    } catch {
      toast.error('Switching failed. Please use manual login.', { id: 'switch' });
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
      {/* Header Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-teal-900 via-slate-900 to-indigo-950 p-8 sm:p-12 text-white shadow-xl mb-10 border border-teal-500/20">
        <div className="relative z-10 max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-teal-500/20 px-3.5 py-1 text-xs font-semibold text-teal-300 border border-teal-400/30 mb-4">
            <Layers className="h-3.5 w-3.5" />
            {lang === 'bn' ? 'অল-ইন-ওয়ান কমান্ড সেন্টার ও ডেমো লঞ্চার' : 'All-in-One Command Center & Evaluator Hub'}
          </div>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white">
            StaySpace Unified Command Center 🇧🇩
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-300 leading-relaxed">
            {lang === 'bn'
              ? 'মূল্যায়নকারী ও ক্লায়েন্টের জন্য প্রস্তুতকৃত বিশেষ ইন্টারফেস। বারবার লগইন-লগআউট না করে এক ক্লিকে যেকোনো অ্যাকাউন্টের কার্যকারিতা পরীক্ষা করুন।'
              : 'Designed for thesis evaluators and clients. Seamlessly switch between all 4 platform roles and test end-to-end workflows from a single unified view.'}
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-4 text-xs text-teal-200">
            <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-lg backdrop-blur">
              <Database className="h-4 w-4 text-emerald-400" /> Supabase Cloud PostgreSQL
            </span>
            <span className="flex items-center gap-1.5 bg-white/10 px-3 py-1.5 rounded-lg backdrop-blur">
              <ShieldCheck className="h-4 w-4 text-teal-400" /> MonsterASP .NET 9 Backend
            </span>
          </div>
        </div>
      </div>

      {/* Role Impersonation Matrix */}
      <div className="mb-12">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-2xl font-black text-slate-800">
              {lang === 'bn' ? 'ভূমিকা অনুযায়ী সরাসরি এক্সেস (Role Switcher)' : '1-Click Role Switcher Matrix'}
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              {lang === 'bn'
                ? 'যে অ্যাকাউন্টের ফিচার দেখতে চান, সেই কার্ডের "প্রবেশ করুন" বাটনে ক্লিক করুন।'
                : 'Click any role card to instantly log in and access that persona’s full dashboard.'}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6">
          {/* 1. Super Admin Card */}
          <div className="flex flex-col justify-between rounded-3xl bg-white border border-slate-200 p-6 shadow-sm hover:shadow-lg hover:border-indigo-300 transition-all">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-indigo-100 text-indigo-700 font-bold px-2.5 py-0.5 text-[10px]">
                  Governance
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-800">Super Admin</h3>
              <p className="text-xs text-slate-400 font-mono mt-0.5">admin@stayspace.com</p>
              <ul className="mt-4 space-y-2 text-xs text-slate-600">
                <li className="flex items-center gap-2">✓ Platform KPIs & Revenue Analytics</li>
                <li className="flex items-center gap-2">✓ Owner NID & KYC Verification</li>
                <li className="flex items-center gap-2">✓ Property Listing Moderation</li>
                <li className="flex items-center gap-2">✓ SaaS Subscription Plans & Audit Logs</li>
              </ul>
            </div>
            <a
              href="https://staysafe-4ux1.vercel.app/admin/login"
              target="_blank"
              rel="noreferrer"
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 py-2.5 text-xs font-bold text-white transition-colors"
            >
              Open Admin Portal <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>

          {/* 2. Property Owner Card */}
          <div className="flex flex-col justify-between rounded-3xl bg-white border border-slate-200 p-6 shadow-sm hover:shadow-lg hover:border-teal-300 transition-all">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-50 border border-teal-100 text-teal-600">
                  <Building className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-teal-100 text-teal-700 font-bold px-2.5 py-0.5 text-[10px]">
                  Landlord
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-800">Property Owner</h3>
              <p className="text-xs text-slate-400 font-mono mt-0.5">karim@stayspace.com</p>
              <ul className="mt-4 space-y-2 text-xs text-slate-600">
                <li className="flex items-center gap-2">✓ Live Occupancy & Rent Dashboard</li>
                <li className="flex items-center gap-2">✓ Add Property 4-Step Wizard (BD)</li>
                <li className="flex items-center gap-2">✓ Approve/Reject Booking Requests</li>
                <li className="flex items-center gap-2">✓ Resolve Maintenance Complaints</li>
              </ul>
            </div>
            <button
              onClick={() => handleRoleSwitch('karim@stayspace.com', 'Owner@12345', '/portal/owner', 'Property Owner')}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 py-2.5 text-xs font-bold text-white transition-colors"
            >
              {lang === 'bn' ? 'ওনার ড্যাশবোর্ডে যান' : 'Switch to Owner'} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 3. Resident Tenant Card */}
          <div className="flex flex-col justify-between rounded-3xl bg-white border border-slate-200 p-6 shadow-sm hover:shadow-lg hover:border-emerald-300 transition-all">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 border border-emerald-100 text-emerald-600">
                  <UserCheck className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-emerald-100 text-emerald-700 font-bold px-2.5 py-0.5 text-[10px]">
                  Resident
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-800">Active Tenant</h3>
              <p className="text-xs text-slate-400 font-mono mt-0.5">shahi@diu.edu.bd</p>
              <ul className="mt-4 space-y-2 text-xs text-slate-600">
                <li className="flex items-center gap-2">✓ Room & Bed Status Dashboard</li>
                <li className="flex items-center gap-2">✓ Digital Tenancy Agreement (#AGR)</li>
                <li className="flex items-center gap-2">✓ bKash Online Rent Payment</li>
                <li className="flex items-center gap-2">✓ AI-Assisted Maintenance Tickets</li>
              </ul>
            </div>
            <button
              onClick={() => handleRoleSwitch('shahi@diu.edu.bd', 'Tenant@12345', '/portal/tenant', 'Active Tenant')}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 py-2.5 text-xs font-bold text-white transition-colors"
            >
              {lang === 'bn' ? 'ভাড়াটিয়া পোর্টালে যান' : 'Switch to Tenant'} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 4. Student Seeker Card */}
          <div className="flex flex-col justify-between rounded-3xl bg-white border border-slate-200 p-6 shadow-sm hover:shadow-lg hover:border-amber-300 transition-all">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 border border-amber-100 text-amber-600">
                  <GraduationCap className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-amber-100 text-amber-700 font-bold px-2.5 py-0.5 text-[10px]">
                  Applicant
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-800">Student Seeker</h3>
              <p className="text-xs text-slate-400 font-mono mt-0.5">tanvir@diu.edu.bd</p>
              <ul className="mt-4 space-y-2 text-xs text-slate-600">
                <li className="flex items-center gap-2">✓ Pan-BD Campus Hub Search</li>
                <li className="flex items-center gap-2">✓ Division & District Cascading Filters</li>
                <li className="flex items-center gap-2">✓ Instant Per-Seat / Bed Booking</li>
                <li className="flex items-center gap-2">✓ Track Application Status</li>
              </ul>
            </div>
            <button
              onClick={() => handleRoleSwitch('tanvir@diu.edu.bd', 'Seeker@12345', '/search', 'Student Seeker')}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 py-2.5 text-xs font-bold text-white transition-colors"
            >
              {lang === 'bn' ? 'সিকার সার্চে যান' : 'Switch to Seeker'} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* 5. Police Officer Card */}
          <div className="flex flex-col justify-between rounded-3xl bg-white border border-slate-200 p-6 shadow-sm hover:shadow-lg hover:border-indigo-400 transition-all">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-indigo-400">
                  <ShieldCheck className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-slate-900 text-indigo-300 font-bold px-2.5 py-0.5 text-[10px]">
                  Verification
                </span>
              </div>
              <h3 className="text-lg font-bold text-slate-800">Police Officer</h3>
              <p className="text-xs text-slate-400 font-mono mt-0.5">inspector.rafiq@dmp.gov.bd</p>
              <ul className="mt-4 space-y-2 text-xs text-slate-600">
                <li className="flex items-center gap-2">✓ Audited NID / Phone Lookup</li>
                <li className="flex items-center gap-2">✓ Property &amp; Landlord Info</li>
                <li className="flex items-center gap-2">✓ Residency History Inspection</li>
                <li className="flex items-center gap-2">✓ Immutable Police Access Logs</li>
              </ul>
            </div>
            <button
              onClick={() => handleRoleSwitch('inspector.rafiq@dmp.gov.bd', 'Police@12345', '/portal/police', 'Police Officer')}
              className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-slate-800 py-2.5 text-xs font-bold text-white transition-colors"
            >
              {lang === 'bn' ? 'পুলিশ পোর্টালে যান' : 'Switch to Police'} <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
