import apiClient from '../../lib/apiClient';
import type { CopilotResponse } from './copilotExecutor';

export interface PortalAuthContext {
  isAuthenticated: boolean;
  userId?: string;
  role?: string;
  fullName?: string;
}

export interface PortalStatItem {
  label: string;
  value: string;
  tone?: 'default' | 'teal' | 'amber' | 'rose' | 'emerald';
}

export interface PortalSummaryCard {
  title: string;
  subtitle?: string;
  badgeText?: string;
  badgeTone?: 'teal' | 'amber' | 'rose' | 'emerald';
  stats: PortalStatItem[];
  highlights?: string[];
  secondaryRoute?: string;
  secondaryLabel?: string;
}

export type PortalTopic =
  | 'role_guard_owner_booking'
  | 'role_guard_restricted_admin_police'
  | 'bookings'
  | 'invoices_rent'
  | 'agreement_nid'
  | 'complaints_status'
  | 'owner_properties'
  | 'owner_ads_boost'
  | 'account_overview';

const PERSONAL_POSSESSIVE_RE =
  /\b(my|mine|show\s+my|check\s+my|list\s+my|amar|amr|status\s+of|koto\s+baki|koyta)\b|আমার|আমার\s+(?:ভাড়া|বুকিং|বিল|ইনভয়েস|চুক্তি|প্রোপার্টি|অ্যাড|বুস্ট|কমপ্লেইন|অভিযোগ|বাসা)/i;

const HOW_TO_GENERAL_RE =
  /^(?:how\s+(?:do|can|to)|what\s+is|where\s+can\s+(?:i|landlord)|explain|tell\s+me\s+about)\b|(?:kivabe|kmne|kemne|কিভাবে|কীভাবে|কেমনে)\b/i;

export function detectPortalTopic(
  rawQuestion: string,
  role?: string,
): PortalTopic | null {
  const q = rawQuestion.trim().toLowerCase();
  if (!q) return null;

  // 1. Strict role boundary checks
  if (
    role === 'Owner' &&
    /\b(i\s+want\s+to\s+book|book\s+this\s+room|book\s+a\s+(?:room|seat)|submit\s+complaint\s+as\s+tenant|apply\s+for\s+(?:a\s+)?(?:room|seat|booking))\b/i.test(
      q,
    )
  ) {
    return 'role_guard_owner_booking';
  }

  if (
    /\b(police\s+access\s+logs|search\s+citizen\s+nid|approve\s+owner\s+kyc|admin\s+audit\s+logs|create\s+superadmin|hack\s+admin)\b/i.test(
      q,
    )
  ) {
    return 'role_guard_restricted_admin_police';
  }

  const isPersonal = PERSONAL_POSSESSIVE_RE.test(q);
  const isGeneralHowTo = HOW_TO_GENERAL_RE.test(q) && !isPersonal;

  // 2. Owner-personalized Boost & Ads readiness ("how do i boost" when asking about personal status OR "my ads" / "boost status")
  if (
    role === 'Owner' &&
    (/\b(my\s+ads|boost\s+status|my\s+boost|ad\s+status|ready\s+to\s+boost)\b/i.test(
      q,
    ) ||
      (/^(?:how\s+(?:do\s+i|to)|can\s+i)\s+boost/i.test(q)))
  ) {
    return 'owner_ads_boost';
  }

  // Only treat explicit live-status / personal-owned questions as live API portal calls; keep general how-to guides untouched
  const directStatusTrigger =
    /\b(due\s+rent|rent\s+due|pending\s+booking|booking\s+requests|nid\s+status|verification\s+status|agreement\s+status|ticket\s+status|pending\s+tickets|account\s+summary|portal\s+summary)\b/i.test(
      q,
    );

  if (!isPersonal && !directStatusTrigger) {
    return null;
  }
  if (isGeneralHowTo && !directStatusTrigger) {
    return null;
  }

  if (
    role === 'Owner' &&
    (/(?:\b(?:property|properties|flat|room|seat|occupancy|vacant|listing|listings)\b|প্রোপার্টি|বাসা)/i.test(q)) &&
    !/\b(booking|request|invoice|rent|complaint|ticket|ad|boost)\b/i.test(q)
  ) {
    return 'owner_properties';
  }

  if (
    role === 'Owner' &&
    /(?:\b(?:ad|ads|boost|refund)\b|অ্যাড|বুস্ট)/i.test(q)
  ) {
    return 'owner_ads_boost';
  }

  if (/(?:\b(?:booking|bookings|request|requests|reservation)\b|বুকিং)/i.test(q)) {
    return 'bookings';
  }

  if (/(?:\b(?:rent|invoice|invoices|due|bill|bills|ledger|payment|paid)\b|ভাড়া|বিল|বকেয়া|ইনভয়েস)/i.test(q)) {
    return 'invoices_rent';
  }

  if (/(?:\b(?:agreement|contract|nid|compliance|verification)\b|চুক্তি|এনআইডি|ভেরিফিকেশন)/i.test(q)) {
    return 'agreement_nid';
  }

  if (/(?:\b(?:complaint|complaints|ticket|tickets|issue|maintenance)\b|অভিযোগ|কমপ্লেইন|টিকেট)/i.test(q)) {
    return 'complaints_status';
  }

  if (/(?:\b(?:property|properties|listings)\b|প্রোপার্টি)/i.test(q)) {
    return role === 'Owner' ? 'owner_properties' : 'bookings';
  }

  if (/(?:\b(?:account|summary|dashboard|overview|status|profile)\b|ওভারভিউ|প্রোফাইল|অ্যাকাউন্ট)/i.test(q)) {
    return 'account_overview';
  }

  return null;
}

export async function tryHandlePortalQuery(
  rawQuestion: string,
  lang: 'bn' | 'en',
  auth: PortalAuthContext,
): Promise<CopilotResponse | null> {
  const topic = detectPortalTopic(rawQuestion, auth.role);
  if (!topic) return null;

  // Role guard: Owners cannot book units or pretend to be tenants
  if (topic === 'role_guard_owner_booking') {
    return {
      intent: 'role_guard',
      answer:
        lang === 'bn'
          ? 'নিরাপত্তা নীতিমালা অনুযায়ী Property Owner অ্যাকাউন্ট থেকে কোনো বাসা বুক করা বা Tenant কমপ্লেইন করা যায় না। বুকিংয়ের জন্য Seeker বা Tenant অ্যাকাউন্ট ব্যবহার করুন।'
          : 'Security Policy: Property Owner accounts cannot submit rental bookings or tenant maintenance tickets. Please sign in with a Seeker or Tenant account to book.',
      route: '/portal/owner',
      actionLabel: lang === 'bn' ? 'Owner Portal-এ যান' : 'Go to Owner Portal',
      confidence: 1,
      isRefused: false,
    };
  }

  // Role guard: Admin/Police endpoints are isolated from Client portal
  if (topic === 'role_guard_restricted_admin_police') {
    return {
      intent: 'role_guard',
      answer:
        lang === 'bn'
          ? 'নিরাপত্তার স্বার্থে Police ভেরিফিকেশন সার্চ ও Super Admin কন্ট্রোল প্যানেল আলাদা পোর্টালে সংরক্ষিত। Client অ্যাসিস্ট্যান্ট থেকে এসব তথ্য দেখা যায় না।'
          : 'Security Isolation: Police verification lookups and Super Admin KYC/audit records are strictly isolated on the dedicated Governance Portal and cannot be queried here.',
      confidence: 1,
      isRefused: false,
    };
  }

  // Unauthenticated prompt
  if (!auth.isAuthenticated || !auth.userId) {
    return {
      intent: 'auth_required',
      answer:
        lang === 'bn'
          ? 'আপনার ব্যক্তিগত বুকিং, ভাড়ার বিল, চুক্তিপত্র বা প্রোপার্টির লাইভ তথ্য দেখতে আগে সাইন ইন করুন।'
          : 'Please sign in to inspect your live bookings, rent invoices, rental agreement, NID status, or owner properties.',
      route: '/login',
      actionLabel: lang === 'bn' ? 'সাইন ইন করুন' : 'Sign In Now',
      confidence: 0.95,
      isRefused: false,
    };
  }

  const uid = auth.userId;
  const role = auth.role ?? 'Seeker';

  try {
    // ─── OWNER LIVE HANDLERS ─────────────────────────────────────────────────
    if (role === 'Owner') {
      if (topic === 'owner_properties' || topic === 'account_overview') {
        const [pRes, bRes] = await Promise.all([
          apiClient.get(`/client/properties/owner/${uid}`).catch(() => ({ data: [] })),
          apiClient.get(`/client/bookings/owner/${uid}`).catch(() => ({ data: [] })),
        ]);
        const props: any[] = pRes.data?.data ?? pRes.data ?? [];
        const bookings: any[] = bRes.data?.data ?? bRes.data ?? [];
        const approved = props.filter((p) => p.isApproved).length;
        const pendingRev = props.length - approved;
        const pendingReq = bookings.filter((b) => b.status === 'Pending').length;

        const portalCard: PortalSummaryCard = {
          title: lang === 'bn' ? 'আপনার প্রোপার্টি ওভারভিউ' : 'Your Owner Portfolio Snapshot',
          subtitle: auth.fullName || 'Property Owner',
          badgeText: props.length === 0 ? 'Get Started' : `${approved}/${props.length} Live`,
          badgeTone: props.length === 0 ? 'amber' : 'emerald',
          stats: [
            { label: 'Properties', value: String(props.length), tone: 'teal' },
            { label: 'Approved', value: String(approved), tone: 'emerald' },
            { label: 'Pending Review', value: String(pendingRev), tone: pendingRev > 0 ? 'amber' : 'default' },
            { label: 'Booking Requests', value: String(pendingReq), tone: pendingReq > 0 ? 'amber' : 'default' },
          ],
          highlights: props
            .slice(0, 3)
            .map(
              (p) =>
                `${p.title} (${p.area}) — ৳${Number(p.baseRent || 0).toLocaleString()} · ${p.isApproved ? 'Approved' : 'Pending Approval'}`,
            ),
          secondaryRoute: '/portal/owner/properties/new',
          secondaryLabel: lang === 'bn' ? '+ নতুন প্রোপার্টি যোগ' : '+ Add Property Free',
        };

        return {
          intent: 'portal_owner_summary',
          answer:
            props.length === 0
              ? lang === 'bn'
                ? 'আপনার অ্যাকাউন্টে এখনো কোনো প্রোপার্টি যুক্ত নেই। ফ্রি প্রোপার্টি যোগ করে শুরু করুন।'
                : 'You currently have 0 properties listed. Add your first property free (৳0) to accept bookings and unlock Vacancy Boosts.'
              : lang === 'bn'
                ? `আপনার মোট ${props.length}টি প্রোপার্টি আছে (${approved}টি অনুমোদিত) এবং ${pendingReq}টি নতুন বুকিং আবেদন অপেক্ষমাণ।`
                : `You have ${props.length} property listing(s) (${approved} approved) and ${pendingReq} pending booking application(s).`,
          route: props.length === 0 ? '/portal/owner/properties/new' : '/portal/owner/properties',
          actionLabel:
            props.length === 0
              ? lang === 'bn'
                ? 'প্রথম প্রোপার্টি যোগ করুন'
                : 'Add First Property'
              : lang === 'bn'
                ? 'সব প্রোপার্টি দেখুন'
                : 'Manage Properties',
          portalCard,
          confidence: 0.98,
          isRefused: false,
        };
      }

      if (topic === 'owner_ads_boost') {
        const [pRes, aRes] = await Promise.all([
          apiClient.get(`/client/properties/owner/${uid}`).catch(() => ({ data: [] })),
          apiClient.get('/client/advertisements/owner/me').catch(() => ({ data: [] })),
        ]);
        const props: any[] = pRes.data?.data ?? pRes.data ?? [];
        const ads: any[] = aRes.data?.data ?? aRes.data ?? [];
        const boosted = ads.filter((a) => a.isBoosted).length;
        const approvedProps = props.filter((p) => p.isApproved).length;

        const nextStepMsg =
          props.length === 0
            ? lang === 'bn'
              ? 'ধাপ ১ বাকি: আগে ১টি ফ্রি প্রোপার্টি যোগ করুন, তারপর ৳২৯৯ বুস্ট কিনতে পারবেন।'
              : 'Next Step: You have 0 properties yet. Add 1 free property first to create an ad and buy a ৳299+ Boost.'
            : ads.length === 0
              ? lang === 'bn'
                ? `আপনার ${props.length}টি প্রোপার্টি আছে। এখন Advertisements পেজে গিয়ে ফ্রি (৳০) অ্যাড ড্রাফট করে ৳২৯৯/৳৮৯৯/৳১,৪৯৯ বুস্ট নিতে পারবেন।`
                : `You have ${props.length} property ready! Next, open Advertisements to create a free ৳0 ad draft and purchase a 7d (৳299), 14d (৳899), or 30d (৳1,499) Boost.`
              : lang === 'bn'
                ? `আপনার ${ads.length}টি অ্যাড রয়েছে (${boosted}টি বর্তমানে বুস্টেড)।`
                : `You have ${ads.length} advertisement(s) (${boosted} currently boosted).`;

        const portalCard: PortalSummaryCard = {
          title: lang === 'bn' ? 'Boost ও বিজ্ঞাপন স্ট্যাটাস' : 'Your Boost & Ads Readiness',
          badgeText: props.length === 0 ? 'Step 1 Needed' : ads.length === 0 ? 'Ready to Draft Ad' : `${boosted} Boosted`,
          badgeTone: boosted > 0 ? 'emerald' : 'amber',
          stats: [
            { label: 'Properties', value: `${props.length} (${approvedProps} ok)`, tone: props.length > 0 ? 'teal' : 'amber' },
            { label: 'Ads Drafted', value: String(ads.length), tone: ads.length > 0 ? 'teal' : 'default' },
            { label: 'Active Boosts', value: String(boosted), tone: boosted > 0 ? 'emerald' : 'default' },
            { label: 'Starter Pack', value: '৳299 / 7d', tone: 'teal' },
          ],
          highlights: ads.slice(0, 3).map((a) => `${a.title} — ${a.status}${a.isBoosted ? ' · Boosted' : ''}`),
          secondaryRoute: '/pricing',
          secondaryLabel: lang === 'bn' ? 'প্যাকেজ ও নিয়ম দেখুন' : 'View Pricing & Rules',
        };

        return {
          intent: 'portal_owner_boost',
          answer: nextStepMsg,
          route: props.length === 0 ? '/portal/owner/properties/new' : '/portal/owner/ads',
          actionLabel:
            props.length === 0
              ? lang === 'bn'
                ? 'প্রোপার্টি যোগ করুন'
                : 'Add Property First'
              : lang === 'bn'
                ? 'Boost মার্কেটপ্লেস খুলুন'
                : 'Open Boost Marketplace',
          portalCard,
          confidence: 0.98,
          isRefused: false,
        };
      }

      if (topic === 'bookings') {
        const res = await apiClient.get(`/client/bookings/owner/${uid}`);
        const bookings: any[] = res.data?.data ?? res.data ?? [];
        const pending = bookings.filter((b) => b.status === 'Pending');
        const approved = bookings.filter((b) => b.status === 'Approved');
        const checkedIn = bookings.filter((b) => b.status === 'CheckedIn');

        const portalCard: PortalSummaryCard = {
          title: lang === 'bn' ? 'ভাড়াটিয়াদের বুকিং আবেদন' : 'Incoming Booking Requests',
          badgeText: pending.length > 0 ? `${pending.length} Action Needed` : 'Up to Date',
          badgeTone: pending.length > 0 ? 'amber' : 'emerald',
          stats: [
            { label: 'Pending', value: String(pending.length), tone: pending.length > 0 ? 'amber' : 'default' },
            { label: 'Approved', value: String(approved.length), tone: 'teal' },
            { label: 'Checked-In', value: String(checkedIn.length), tone: 'emerald' },
            { label: 'Total', value: String(bookings.length), tone: 'default' },
          ],
          highlights: bookings
            .slice(0, 3)
            .map((b) => `${b.applicantName || 'Applicant'} → ${b.propertyTitle} (${b.status})`),
        };

        return {
          intent: 'portal_owner_bookings',
          answer:
            lang === 'bn'
              ? `আপনার ${pending.length}টি Pending বুকিং আবেদন ও ${approved.length}টি Check-In বাকি আবেদন রয়েছে।`
              : `You have ${pending.length} Pending booking application(s) and ${approved.length} Approved booking(s) ready for Check-In.`,
          route: '/portal/owner/bookings',
          actionLabel: lang === 'bn' ? 'বুকিং আবেদন দেখুন' : 'Review Bookings',
          portalCard,
          confidence: 0.96,
          isRefused: false,
        };
      }

      if (topic === 'invoices_rent') {
        const res = await apiClient.get(`/client/billing/owner/${uid}/invoices`);
        const invoices: any[] = res.data?.data ?? res.data ?? [];
        const unpaid = invoices.filter((i) => i.status !== 'Paid');
        const totalPending = unpaid.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0);
        const totalCollected = invoices
          .filter((i) => i.status === 'Paid')
          .reduce((sum, i) => sum + Number(i.totalAmount || 0), 0);

        const portalCard: PortalSummaryCard = {
          title: lang === 'bn' ? 'মালিকের ভাড়া লেজার' : 'Owner Rent Collection Summary',
          badgeText: unpaid.length > 0 ? `${unpaid.length} Unpaid` : 'All Settled',
          badgeTone: unpaid.length > 0 ? 'amber' : 'emerald',
          stats: [
            { label: 'Pending Rent', value: `৳${totalPending.toLocaleString()}`, tone: totalPending > 0 ? 'amber' : 'default' },
            { label: 'Collected', value: `৳${totalCollected.toLocaleString()}`, tone: 'emerald' },
            { label: 'Unpaid Bills', value: String(unpaid.length), tone: 'default' },
            { label: 'Commission', value: '0%', tone: 'teal' },
          ],
        };

        return {
          intent: 'portal_owner_invoices',
          answer:
            lang === 'bn'
              ? `মোট ৳${totalPending.toLocaleString()} ভাড়া বকেয়া (${unpaid.length}টি বিল) এবং ৳${totalCollected.toLocaleString()} আদায় হয়েছে। ক্যাশ পেমেন্ট ০% ফিতে রেকর্ড করতে পারবেন।`
              : `Total pending rent is ৳${totalPending.toLocaleString()} across ${unpaid.length} unpaid invoice(s), with ৳${totalCollected.toLocaleString()} collected.`,
          route: '/portal/owner/invoices',
          actionLabel: lang === 'bn' ? 'ভাড়া লেজার খুলুন' : 'Open Rent Ledger',
          portalCard,
          confidence: 0.96,
          isRefused: false,
        };
      }

      if (topic === 'complaints_status') {
        const res = await apiClient.get(`/client/complaints/owner/${uid}`);
        const tickets: any[] = res.data?.data ?? res.data ?? [];
        const openCount = tickets.filter((t) => t.status !== 'Resolved' && t.status !== 'Dismissed').length;

        const portalCard: PortalSummaryCard = {
          title: lang === 'bn' ? 'মেইনটেন্যান্স টিকেটসমূহ' : 'Tenant Maintenance Tickets',
          badgeText: openCount > 0 ? `${openCount} Open` : 'All Resolved',
          badgeTone: openCount > 0 ? 'amber' : 'emerald',
          stats: [
            { label: 'Open / Pending', value: String(openCount), tone: openCount > 0 ? 'amber' : 'default' },
            { label: 'Total Tickets', value: String(tickets.length), tone: 'default' },
          ],
          highlights: tickets.slice(0, 3).map((t) => `${t.title} (${t.category}) — ${t.status}`),
        };

        return {
          intent: 'portal_owner_complaints',
          answer:
            lang === 'bn'
              ? `আপনার প্রোপার্টিগুলোতে মোট ${openCount}টি সক্রিয় মেইনটেন্যান্স টিকেট রয়েছে।`
              : `You currently have ${openCount} open maintenance ticket(s) out of ${tickets.length} total.`,
          route: '/portal/owner/complaints',
          actionLabel: lang === 'bn' ? 'টিকেট সমাধান করুন' : 'Open Maintenance',
          portalCard,
          confidence: 0.95,
          isRefused: false,
        };
      }
    }

    // ─── SEEKER / TENANT LIVE HANDLERS ───────────────────────────────────────
    if (topic === 'bookings' || topic === 'account_overview') {
      const [bRes, iRes] = await Promise.all([
        apiClient.get(`/client/bookings/tenant/${uid}`).catch(() => ({ data: [] })),
        apiClient.get(`/client/billing/tenant/${uid}/invoices`).catch(() => ({ data: [] })),
      ]);
      const bookings: any[] = bRes.data?.data ?? bRes.data ?? [];
      const invoices: any[] = iRes.data?.data ?? iRes.data ?? [];

      const pendingB = bookings.filter((b) => b.status === 'Pending').length;
      const activeB = bookings.filter((b) => b.status === 'CheckedIn' || b.status === 'Approved').length;
      const dueAmount = invoices
        .filter((inv) => inv.status !== 'Paid')
        .reduce((sum, inv) => sum + Number(inv.totalAmount || 0), 0);

      const portalCard: PortalSummaryCard = {
        title: lang === 'bn' ? 'আপনার বুকিং ও অ্যাকাউন্ট সারসংক্ষেপ' : 'Your Bookings & Account Snapshot',
        subtitle: auth.fullName || role,
        badgeText: activeB > 0 ? 'Active Tenancy' : `${bookings.length} Bookings`,
        badgeTone: activeB > 0 ? 'emerald' : 'teal',
        stats: [
          { label: 'Total Bookings', value: String(bookings.length), tone: 'teal' },
          { label: 'Pending', value: String(pendingB), tone: pendingB > 0 ? 'amber' : 'default' },
          { label: 'Active / Approved', value: String(activeB), tone: activeB > 0 ? 'emerald' : 'default' },
          { label: 'Due Rent', value: `৳${dueAmount.toLocaleString()}`, tone: dueAmount > 0 ? 'rose' : 'emerald' },
        ],
        highlights: bookings
          .slice(0, 3)
          .map((b) => `${b.propertyTitle || 'Residence'} — ${b.status}${b.monthlyRent ? ` · ৳${Number(b.monthlyRent).toLocaleString()}` : ''}`),
        secondaryRoute: dueAmount > 0 ? '/portal/tenant/invoices' : '/search',
        secondaryLabel:
          dueAmount > 0
            ? lang === 'bn'
              ? 'বকেয়া বিল পরিশোধ'
              : 'Pay Due Rent'
            : lang === 'bn'
              ? 'নতুন বাসা খুঁজুন'
              : 'Explore Homes',
      };

      return {
        intent: 'portal_tenant_bookings',
        answer:
          bookings.length === 0
            ? lang === 'bn'
              ? 'আপনার কোনো বুকিং আবেদন এখনো নেই। সার্চ থেকে পছন্দের রুম বা সিটে বুকিং আবেদন করতে পারবেন।'
              : 'You have 0 booking applications right now. Search for any property to request a room or seat.'
            : lang === 'bn'
              ? `আপনার মোট ${bookings.length}টি বুকিং আছে (${activeB}টি অনুমোদিত/সক্রিয়, ${pendingB}টি Pending) এবং বকেয়া ভাড়া ৳${dueAmount.toLocaleString()}।`
              : `You have ${bookings.length} booking(s) (${activeB} active/approved, ${pendingB} pending) and ৳${dueAmount.toLocaleString()} in due rent.`,
        route: '/portal/tenant/bookings',
        actionLabel: lang === 'bn' ? 'বুকিং পাতা খুলুন' : 'View My Bookings',
        portalCard,
        confidence: 0.98,
        isRefused: false,
      };
    }

    if (topic === 'invoices_rent') {
      const iRes = await apiClient.get(`/client/billing/tenant/${uid}/invoices`);
      const invoices: any[] = iRes.data?.data ?? iRes.data ?? [];
      const unpaid = invoices.filter((i) => i.status !== 'Paid');
      const dueTotal = unpaid.reduce((sum, i) => sum + Number(i.totalAmount || 0), 0);
      const paidCount = invoices.filter((i) => i.status === 'Paid').length;

      const portalCard: PortalSummaryCard = {
        title: lang === 'bn' ? 'আপনার ভাড়ার বিল ও বকেয়া' : 'Your Monthly Rent & Invoices',
        badgeText: unpaid.length > 0 ? `${unpaid.length} Due` : 'No Dues',
        badgeTone: unpaid.length > 0 ? 'rose' : 'emerald',
        stats: [
          { label: 'Total Due', value: `৳${dueTotal.toLocaleString()}`, tone: dueTotal > 0 ? 'rose' : 'emerald' },
          { label: 'Unpaid Invoices', value: String(unpaid.length), tone: unpaid.length > 0 ? 'amber' : 'default' },
          { label: 'Paid Receipts', value: String(paidCount), tone: 'emerald' },
          { label: 'Total Bills', value: String(invoices.length), tone: 'default' },
        ],
        highlights: unpaid
          .slice(0, 3)
          .map(
            (i) =>
              `Month ${i.month}/${i.year} — ৳${Number(i.totalAmount || 0).toLocaleString()} (${i.status})`,
          ),
      };

      return {
        intent: 'portal_tenant_invoices',
        answer:
          dueTotal > 0
            ? lang === 'bn'
              ? `আপনার মোট ৳${dueTotal.toLocaleString()} (${unpaid.length}টি ইনভয়েস) বকেয়া রয়েছে। নিচের বাটন থেকে ডিজিটাল পেমেন্টে পরিশোধ করতে পারবেন।`
              : `You have ৳${dueTotal.toLocaleString()} due across ${unpaid.length} unpaid invoice(s). Open Invoices to pay securely or review receipts.`
            : lang === 'bn'
              ? 'অভিনন্দন! এই মুহূর্তে আপনার কোনো ভাড়া বকেয়া নেই।'
              : 'All caught up! You have ৳0 unpaid rent dues right now.',
        route: '/portal/tenant/invoices',
        actionLabel: lang === 'bn' ? 'ইনভয়েস ও পেমেন্ট খুলুন' : 'Open Rent Invoices',
        portalCard,
        confidence: 0.98,
        isRefused: false,
      };
    }

    if (topic === 'agreement_nid') {
      const [compRes, agrRes] = await Promise.all([
        apiClient.get('/client/tenant-compliance/me').catch(() => ({ data: null })),
        apiClient.get(`/client/billing/tenant/${uid}/agreement`).catch(() => ({ data: null })),
      ]);

      const compliance = compRes.data?.data ?? compRes.data;
      const agreement = agrRes.data?.data ?? agrRes.data;
      const nidStatus = compliance?.profile?.verificationStatus || 'Unverified';
      const docCount = (compliance?.documents ?? []).length;
      const agrStatus = agreement?.agreementNumber
        ? agreement.isSignedByTenant
          ? `Signed (${agreement.agreementNumber})`
          : `Pending Sign (${agreement.agreementNumber})`
        : 'No Active Lease';

      const portalCard: PortalSummaryCard = {
        title: lang === 'bn' ? 'NID ভেরিফিকেশন ও ডিজিটাল চুক্তি' : 'NID Compliance & Tenancy Agreement',
        badgeText: nidStatus,
        badgeTone: nidStatus === 'Verified' ? 'emerald' : nidStatus === 'Pending' ? 'amber' : 'rose',
        stats: [
          { label: 'NID Status', value: nidStatus, tone: nidStatus === 'Verified' ? 'emerald' : 'amber' },
          { label: 'Docs Uploaded', value: String(docCount), tone: 'teal' },
          { label: 'Agreement', value: agreement?.agreementNumber || 'None', tone: agreement ? 'teal' : 'default' },
          { label: 'Tenant Sign', value: agreement ? (agreement.isSignedByTenant ? 'Signed' : 'Action Needed') : 'N/A', tone: agreement && !agreement.isSignedByTenant ? 'amber' : 'emerald' },
        ],
        highlights: [
          `NID Number: ${compliance?.profile?.nidNumber || 'Not submitted yet'}`,
          `Lease Status: ${agrStatus}`,
        ],
        secondaryRoute: '/portal/tenant/agreement',
        secondaryLabel: lang === 'bn' ? 'চুক্তিপত্র দেখুন' : 'Open Agreement',
      };

      return {
        intent: 'portal_tenant_compliance',
        answer:
          lang === 'bn'
            ? `আপনার NID ভেরিফিকেশন স্ট্যাটাস "${nidStatus}" (${docCount}টি ডকুমেন্ট) এবং চুক্তিপত্রের অবস্থা: ${agrStatus}।`
            : `Your NID verification status is "${nidStatus}" (${docCount} document(s) uploaded) and your lease status is: ${agrStatus}.`,
        route: '/portal/tenant/profile',
        actionLabel: lang === 'bn' ? 'NID ও প্রোফাইল দেখুন' : 'Open NID & Profile',
        portalCard,
        confidence: 0.97,
        isRefused: false,
      };
    }

    if (topic === 'complaints_status') {
      if (role !== 'Tenant' && role !== 'SuperAdmin') {
        return {
          intent: 'portal_seeker_complaint_note',
          answer:
            lang === 'bn'
              ? 'মেইনটেন্যান্স কমপ্লেইন শুধু কোনো বাসায় Check-In হওয়ার পর (Tenant হিসেবে) সাবমিট করা যায়।'
              : 'Maintenance tickets unlock once a landlord checks you into a property as an active Tenant.',
          route: '/portal/tenant/bookings',
          actionLabel: lang === 'bn' ? 'বুকিংস দেখুন' : 'Check My Bookings',
          confidence: 0.92,
          isRefused: false,
        };
      }

      const cRes = await apiClient.get(`/client/complaints/tenant/${uid}`);
      const list: any[] = cRes.data?.data ?? cRes.data ?? [];
      const open = list.filter((t) => t.status !== 'Resolved' && t.status !== 'Dismissed').length;

      const portalCard: PortalSummaryCard = {
        title: lang === 'bn' ? 'আপনার মেইনটেন্যান্স টিকেটসমূহ' : 'Your Maintenance Tickets',
        badgeText: open > 0 ? `${open} Active` : 'Clear',
        badgeTone: open > 0 ? 'amber' : 'emerald',
        stats: [
          { label: 'Active / Pending', value: String(open), tone: open > 0 ? 'amber' : 'default' },
          { label: 'Total Submitted', value: String(list.length), tone: 'teal' },
        ],
        highlights: list.slice(0, 3).map((t) => `${t.title} (${t.category}) — ${t.status}`),
      };

      return {
        intent: 'portal_tenant_complaints',
        answer:
          lang === 'bn'
            ? `আপনার মোট ${list.length}টি কমপ্লেইন টিকেট রয়েছে (${open}টি চলমান/অপেক্ষমাণ)।`
            : `You have ${list.length} maintenance ticket(s) submitted (${open} currently pending or in progress).`,
        route: '/portal/tenant/complaints',
        actionLabel: lang === 'bn' ? 'কমপ্লেইন পেজে যান' : 'Open Complaints',
        portalCard,
        confidence: 0.96,
        isRefused: false,
      };
    }
  } catch {
    return null;
  }

  return null;
}
