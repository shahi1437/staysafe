import React from 'react';
import toast from 'react-hot-toast';
import { Copy, ExternalLink, Scale } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardBody } from '../../components/ui/Card';
import { PageIntro } from '../../components/ui/PageParts';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useI18nStore } from '../../store/i18nStore';

const LAW_URL = 'https://bdlaws.minlaw.gov.bd/act-details-748.html';

interface Right {
  section: string;
  title: { bn: string; en: string };
  text: { bn: string; en: string };
}

// Summaries of the official text at LAW_URL, read in December 2026. Check it again before changing a figure.
const RIGHTS: Right[] = [
  {
    section: '10',
    title: { bn: 'এক মাসের বেশি অগ্রিম নয়', en: 'No more than one month in advance' },
    text: {
      bn: 'ভাড়া নিয়ন্ত্রকের আগাম অনুমতি ছাড়া মালিক এক মাসের ভাড়ার বেশি অগ্রিম চাইতে বা নিতে পারেন না। ভাড়ার বাইরে সালামি, জামানত বা প্রিমিয়াম চাওয়াও নিষেধ।',
      en: 'Without the rent controller’s approval, an owner may not ask for or take more than one month’s rent in advance. Asking for salami, a deposit or a premium on top of rent is also barred.',
    },
  },
  {
    section: '13, 27',
    title: { bn: 'ভাড়া দিলে রসিদ পাবেন', en: 'You must get a receipt' },
    text: {
      bn: 'ভাড়া পেলে মালিককে সঙ্গে সঙ্গে সই করা রসিদ দিতে হয়। না দিলে ভাড়াটিয়ার অভিযোগে আদায় করা টাকার দ্বিগুণ জরিমানা হতে পারে।',
      en: 'The owner must give a signed receipt as soon as rent is paid. Refusing can lead to a fine of double the amount collected, on the tenant’s complaint.',
    },
  },
  {
    section: '18',
    title: { bn: 'নিয়মিত ভাড়া দিলে সাধারণত উচ্ছেদ করা যায় না', en: 'Paying tenants are generally protected from eviction' },
    text: {
      bn: 'ঠিকমতো ভাড়া দিলে ও শর্ত মানলে আদালত সাধারণত উচ্ছেদের আদেশ দেবে না। চুক্তিতে তারিখ না থাকলে পরের মাসের ১৫ তারিখের মধ্যে ভাড়া দিতে হবে। ব্যতিক্রম আছে, যেমন লিখিত অনুমতি ছাড়া সাবলেট দেওয়া, প্রতিবেশীকে বিরক্ত করা, বা মালিকের নিজের থাকার জন্য সত্যিই বাসাটি দরকার হওয়া।',
      en: 'If you pay properly and keep the terms, a court will generally not order eviction. Where the contract sets no date, rent is due within 15 days of the next month. There are exceptions, such as subletting without written consent, causing a nuisance, or the owner genuinely needing the home.',
    },
  },
  {
    section: '15, 16',
    title: { bn: 'মানসম্মত ভাড়া ঠিক করানো যায়', en: 'A standard rent can be set' },
    text: {
      bn: 'মালিক বা ভাড়াটিয়া আবেদন করলে ভাড়া নিয়ন্ত্রক মানসম্মত ভাড়া ঠিক করে দেন। দুই বছর পর পর তা আবার ঠিক করা যায়। এর চেয়ে বেশি ভাড়া আদায় করা যায় না (ধারা ৭)।',
      en: 'On an application from either side, the controller sets a standard rent. It can be set again every two years, and rent above it cannot be recovered (section 7).',
    },
  },
  {
    section: '19',
    title: { bn: 'মালিক ভাড়া না নিলে জমা দিতে পারেন', en: 'You can deposit rent the owner refuses' },
    text: {
      bn: 'ডাক মানি অর্ডারে পাঠানো ভাড়া মালিক ফিরিয়ে দিলে, টাকা ফেরত আসার ১৫ দিনের মধ্যে ভাড়া নিয়ন্ত্রকের কাছে জমা দেওয়া যায়। এতে আপনি বকেয়াদার হন না।',
      en: 'If the owner refuses rent sent by postal money order, you can deposit it with the controller within 15 days of its return, which protects you from being treated as a defaulter.',
    },
  },
  {
    section: '21',
    title: { bn: 'দরকারি মেরামত', en: 'Necessary repairs' },
    text: {
      bn: 'মালিকের করার কথা এমন মেরামত না হলে নিয়ন্ত্রকের কাছে আবেদন করা যায়। নোটিশের ৩০ দিনেও কাজ না হলে অনুমতি নিয়ে নিজে করিয়ে খরচ ভাড়া থেকে কাটা যায়। জরুরি হলে মালিককে ৭২ ঘণ্টার নোটিশ দিয়ে তার কপি ও খরচের হিসাব নিয়ন্ত্রককে দিতে হয়। সাধারণত বছরে মোট ভাড়ার ছয় ভাগের এক ভাগের বেশি কাটা যায় না।',
      en: 'If the owner does not do repairs they are bound to do, you can apply to the controller. If nothing happens 30 days after the notice, you may get permission to do them and deduct the cost. In an emergency, give the owner 72 hours’ notice and send the controller a copy with an estimate. Deductions are normally capped at one sixth of a year’s rent.',
    },
  },
  {
    section: '24',
    title: { bn: 'পানি বা বিদ্যুৎ বন্ধ করে চাপ দেওয়া যায় না', en: 'Utilities cannot be cut to force you out' },
    text: {
      bn: 'আইনে সুরক্ষা পাওয়া ভাড়াটিয়ার চুক্তির সুবিধা ইচ্ছা করে বন্ধ করা দণ্ডনীয়। প্রথমবার ৫০০ টাকা, পরে প্রতিবার ১,০০০ টাকা পর্যন্ত জরিমানা।',
      en: 'Deliberately cutting a service included in a protected tenant’s rent is punishable: up to BDT 500 the first time and BDT 1,000 each time after.',
    },
  },
  {
    section: '14, 28',
    title: { bn: 'অভিযোগ কোথায় করবেন', en: 'Where to complain' },
    text: {
      bn: 'এসব অভিযোগ লিখিতভাবে ভাড়া নিয়ন্ত্রকের কাছে করতে হয়। বেআইনিভাবে নেওয়া অগ্রিম বা জামানত ফেরত চাইলে টাকা দেওয়ার ছয় মাসের মধ্যে আবেদন করুন।',
      en: 'Complaints go to the rent controller in writing. To get back an unlawful advance or deposit, apply within six months of paying it.',
    },
  },
];

const TEMPLATES = [
  {
    title: { bn: 'মেরামতের অনুরোধ', en: 'Repair request' },
    body: `তারিখ: ____

প্রতি
____ (মালিকের নাম)

বিষয়: বাসার জরুরি মেরামতের অনুরোধ

জনাব/জনাবা,
আমি ____ (ঠিকানা) বাসার ভাড়াটিয়া। ____ (তারিখ) থেকে বাসায় এই সমস্যা হচ্ছে: ____।
এতে বসবাসে কষ্ট হচ্ছে। অনুগ্রহ করে ____ (তারিখ)-এর মধ্যে মেরামত করে দিন। সমস্যার ছবি সঙ্গে দিলাম।

ধন্যবাদান্তে,
____ (নাম ও ফোন)`,
  },
  {
    title: { bn: 'ভাড়ার রসিদ চাওয়া', en: 'Asking for a rent receipt' },
    body: `তারিখ: ____

প্রতি
____ (মালিকের নাম)

বিষয়: ভাড়ার রসিদ প্রদানের অনুরোধ

জনাব/জনাবা,
আমি ____ (মাস) মাসের ভাড়া বাবদ ____ টাকা ____ (তারিখ) তারিখে ____ (নগদ/বিকাশ/ব্যাংক) মাধ্যমে দিয়েছি।
অনুগ্রহ করে সই করা রসিদ দিন।

ধন্যবাদান্তে,
____ (নাম, ঠিকানা ও ফোন)`,
  },
  {
    title: { bn: 'বাসা ছাড়ার নোটিশ', en: 'Moving-out notice' },
    body: `তারিখ: ____

প্রতি
____ (মালিকের নাম)

বিষয়: বাসা ছাড়ার নোটিশ

জনাব/জনাবা,
আমি ____ (ঠিকানা) বাসাটি ____ (তারিখ) তারিখে ছেড়ে দেব। চুক্তি অনুযায়ী আগাম জানালাম।
বাসা বুঝিয়ে দেওয়ার জন্য একটি সময় ঠিক করে দিন। আমার জমা রাখা ____ টাকার হিসাব সেদিন মিটিয়ে দেওয়ার অনুরোধ করছি।

ধন্যবাদান্তে,
____ (নাম ও ফোন)`,
  },
  {
    title: { bn: 'জমা টাকা ফেরত চাওয়া', en: 'Asking for a deposit back' },
    body: `তারিখ: ____

প্রতি
____ (মালিকের নাম)

বিষয়: জমা টাকা ফেরতের অনুরোধ

জনাব/জনাবা,
আমি ____ (ঠিকানা) বাসাটি ____ (তারিখ) তারিখে বুঝিয়ে দিয়েছি। বাসা নেওয়ার সময় আমি ____ টাকা জমা দিয়েছিলাম।
অনুগ্রহ করে ____ (তারিখ)-এর মধ্যে টাকা ফেরত দিন। কোনো টাকা কাটলে কারণ ও বিলসহ লিখিত হিসাব দিন।

ধন্যবাদান্তে,
____ (নাম ও ফোন)`,
  },
];

const Disclaimer: React.FC<{ isBn: boolean }> = ({ isBn }) => (
  <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900">
    <p className="font-bold">{isBn ? 'এটি আইনি পরামর্শ নয়' : 'This is not legal advice'}</p>
    <p className="mt-1">
      {isBn
        ? 'এটি সহজ ভাষায় লেখা সাধারণ তথ্য। আইনটি সব এলাকায় কার্যকর না-ও হতে পারে। কোনো পদক্ষেপ নেওয়ার আগে আইনজীবী বা সরকারি আইনি সহায়তা কেন্দ্রের সাথে কথা বলুন।'
        : 'This is general information in plain language. The Act may not apply in every area. Speak to a lawyer or a government legal aid office before you act.'}
    </p>
  </div>
);

export const TenantRightsPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  const l = isBn ? 'bn' : 'en';
  usePageMeta(
    isBn ? 'ভাড়াটিয়ার অধিকার' : 'Tenant rights',
    isBn ? 'বাড়ী ভাড়া নিয়ন্ত্রণ আইন, ১৯৯১ সহজ বাংলায়, সঙ্গে দরকারি চিঠির নমুনা।' : 'The 1991 rent control Act in plain words, with letter templates.',
  );

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(isBn ? 'কপি হয়েছে।' : 'Copied.');
    } catch {
      toast.error(isBn ? 'কপি করা যায়নি। লেখাটি সিলেক্ট করে কপি করুন।' : 'Could not copy. Select the text instead.');
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 py-10 sm:py-14 space-y-10">
      <div>
        <PageIntro title={isBn ? 'ভাড়াটিয়া হিসেবে আপনার অধিকার' : 'Your rights as a tenant'}>
          {isBn
            ? 'বাড়ী ভাড়া নিয়ন্ত্রণ আইন, ১৯৯১-এর দরকারি কথাগুলো সহজ বাংলায়।'
            : 'The useful parts of the Premises Rent Control Act, 1991, in plain words.'}
        </PageIntro>
        <Disclaimer isBn={isBn} />
      </div>

      <section className="space-y-4">
        {RIGHTS.map((right) => (
          <Card key={right.section}>
            <CardBody>
              <h2 className="flex items-start gap-2 font-bold text-slate-800">
                <Scale className="mt-0.5 h-5 w-5 shrink-0 text-teal-600" /> {right.title[l]}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-700">{right.text[l]}</p>
              <p className="mt-2 text-xs font-semibold text-slate-500">
                {isBn ? 'ধারা' : 'Section'} {right.section}
              </p>
            </CardBody>
          </Card>
        ))}
        <a href={LAW_URL} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-700 hover:underline">
          <ExternalLink className="h-4 w-4" /> {isBn ? 'সরকারি ওয়েবসাইটে পুরো আইনটি পড়ুন' : 'Read the full Act on the government website'}
        </a>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-bold text-slate-800">{isBn ? 'চিঠির নমুনা' : 'Letter templates (in Bangla)'}</h2>
        {TEMPLATES.map((template) => (
          <details key={template.title.en} className="rounded-2xl border border-slate-200 bg-white p-5">
            <summary className="cursor-pointer font-bold text-slate-800">{template.title[l]}</summary>
            <pre className="mt-4 whitespace-pre-wrap rounded-xl bg-slate-50 p-4 font-sans text-sm leading-relaxed text-slate-700">{template.body}</pre>
            <Button size="sm" variant="outline" className="mt-3" onClick={() => void copy(template.body)}>
              <Copy className="h-4 w-4" /> {isBn ? 'কপি করুন' : 'Copy'}
            </Button>
          </details>
        ))}
      </section>

      <Disclaimer isBn={isBn} />
    </div>
  );
};
