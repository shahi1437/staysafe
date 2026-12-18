import React from 'react';
import { Link } from 'react-router-dom';
import { usePageMeta } from '../../hooks/usePageMeta';
import { useI18nStore } from '../../store/i18nStore';

type Section = { title: string; points: string[] };

// Every statement here describes what the code does. Change both together.
const PRIVACY: { bn: Section[]; en: Section[] } = {
  bn: [
    { title: 'আমরা কী রাখি', points: ['অ্যাকাউন্ট: নাম, ইমেইল, ফোন। পাসওয়ার্ড পড়া যায় না এমনভাবে রাখা হয়।', 'বুকিং, বিল, চুক্তি, মেসেজ ও রিভিউ।', 'আপনি দিলে: NID নম্বর ও ছবি, স্থায়ী ঠিকানা, জরুরি যোগাযোগের নম্বর।', 'SOS চালু করলে ও অনুমতি দিলে আপনার অবস্থান।', 'চুক্তিতে সই করার সময় ও ইন্টারনেট ঠিকানা (IP)।'] },
    { title: 'NID কেন লাগে, কে দেখেন', points: ['মালিক ও ভাড়াটিয়ার পরিচয় যাচাইয়ের জন্য।', 'ছবি দেখতে পারেন শুধু আপনি, অ্যাডমিন, এবং অ্যাডমিনের অনুমোদিত পুলিশ কর্মকর্তা।', 'পুলিশের প্রতিটি খোঁজ কারণসহ লিখে রাখা হয়।', 'বাড়ির মালিক আপনার NID-এর ছবি দেখেন না। ভাড়াটিয়া হিসেবে যুক্ত থাকলে নম্বরটি দেখতে পারেন।', 'ছবির লিংক এক ঘণ্টা পর আর কাজ করে না।'] },
    { title: 'অন্যরা আপনার কী দেখেন', points: ['"বাসা চাই" বা বাসা বদলের পোস্টে সবাই আপনার নামের প্রথম অংশ ও লেখাটি দেখেন, ফোন নম্বর নয়।', 'কোনো পোস্টে "আমি আগ্রহী" চাপলে আপনার নাম ও ফোন নম্বর শুধু পোস্টদাতা পান।', 'পরিবারের লিংক বানালে যাঁর কাছে লিংক আছে তিনি আপনার নামের প্রথম অংশ, বাসার নাম ও এলাকা আর ভাড়া দেওয়া হয়েছে কি না দেখেন। লিংকটি যেকোনো সময় বন্ধ করা যায়।', 'সুনাম কার্ডের লিংকে দেখায় আপনার নামের প্রথম অংশ, NID যাচাই হয়েছে কি না আর কয় মাস সময়মতো ভাড়া দিয়েছেন। আপনি লিংক না দিলে কেউ দেখেন না।', 'দল সম্পূর্ণ হয়ে সবাই রাজি হলে বাসার মালিক দলের উদ্যোক্তার নাম ও ফোন পান। সিট বদলে দুজন রাজি হলে দুজন ও দুই মালিক নাম ও ফোন পান।', 'চ্যাটের ছবি ও ভয়েস শুধু ওই কথোপকথনের দুজন খুলতে পারেন। ওঠা-ছাড়ার ছবি দেখেন শুধু মালিক ও ওই ভাড়াটিয়া।', '"বাসা আসলে কেমন" প্রশ্নের উত্তর নাম ছাড়া গড় করে দেখানো হয়, অন্তত দুজন উত্তর দিলে।'] },
    { title: 'কারা আমাদের হয়ে তথ্য রাখেন বা পাঠান', points: ['ওয়েবসাইট, ডেটাবেজ ও ইমেইল সেবা বাইরের প্রতিষ্ঠানের সার্ভারে চলে, যা বাংলাদেশের বাইরে হতে পারে।', 'অনলাইন পেমেন্ট SSLCommerz-এর পাতায় হয়। আপনার কার্ড বা পিন আমরা পাই না।', '"আমার কাছাকাছি" চাপলে বা ম্যাপে পিন দিলে জায়গাটির নাম জানতে শুধু ওই অবস্থান ম্যাপ সেবায় (Barikoi বা OpenStreetMap) যায়, আপনার নাম বা ফোন নয়।', 'নিরাপত্তার জন্য প্রতিটি লগইনের সময়, ডিভাইসের ধরন আর নেটওয়ার্কের আংশিক ঠিকানা ৯০ দিন রাখা হয়।', 'আমরা আপনার তথ্য বিক্রি করি না।'] },
    { title: 'কতদিন থাকে', points: ['অ্যাকাউন্ট মুছলে পছন্দ, সার্চ, নোটিফিকেশন, সুরক্ষার তথ্য ও রুমমেট প্রোফাইল সঙ্গে সঙ্গে মুছে যায়, নাম ও ইমেইল সরিয়ে ফেলা হয়।', 'ভাড়া, লেনদেন ও পরিচয় যাচাইয়ের রেকর্ড হিসাব ও আইনি প্রয়োজনে থেকে যায়।'] },
    { title: 'আপনার অধিকার', points: ['প্রোফাইল পেজ থেকে নিজের সব তথ্য ডাউনলোড করতে পারবেন।', 'সেখান থেকেই অ্যাকাউন্ট মুছতে পারবেন।', 'ভুল তথ্য ঠিক করতে বা প্রশ্ন থাকলে আমাদের ইমেইল করুন।'] },
  ],
  en: [
    { title: 'What we keep', points: ['Account: name, email, phone. Passwords are stored so that nobody can read them.', 'Bookings, bills, agreements, messages and reviews.', 'If you give them: NID number and photos, permanent address, emergency contact.', 'Your location, if you start an SOS and allow it.', 'The time and internet address (IP) when you sign an agreement.'] },
    { title: 'Why NID, and who sees it', points: ['To check who owners and tenants are.', 'Photos can be opened only by you, administrators, and police officers an administrator approved.', 'Every police search is recorded with its reason.', 'Landlords do not see your NID photos. If you are their tenant they can see the number.', 'A photo link stops working after one hour.'] },
    { title: 'What others see', points: ['On a home request or moving post everyone sees your first name and the text, never your phone number.', 'When you press "I am interested", only the person who posted gets your name and phone number.', 'Anyone with your family link sees your first name, the home and area, and whether the rent is paid. You can stop the link at any time.', 'A tenant card link shows your first name, whether your NID is checked and how many months you paid on time. Nobody sees it unless you share it.', 'When a full group agrees on a home, its owner gets the name and phone number of the person who started it. When two people agree to swap, both of them and both owners get names and numbers.', 'Photos and voice messages in a chat open only for the two people in it. Move-in and move-out photos are seen only by the owner and that tenant.', 'Answers about what a home is really like are shown as an average without names, once two people have answered.'] },
    { title: 'Who handles data for us', points: ['The website, database and email run on servers of other companies, which may be outside Bangladesh.', 'Online payments happen on SSLCommerz pages. We never receive your card or PIN.', 'When you press "Near me" or place a pin, that position alone goes to a map service (Barikoi or OpenStreetMap) to get the name of the place, never your name or phone.', 'For safety, the time of each sign-in, the kind of device and a part of the network address are kept for 90 days.', 'We do not sell your data.'] },
    { title: 'How long it stays', points: ['Deleting your account removes favourites, searches, notifications, safety details and roommate profile at once, and takes away your name and email.', 'Rent, payment and identity-check records stay for accounting and legal needs.'] },
    { title: 'Your rights', points: ['Download everything we hold about you from your profile page.', 'Delete your account there as well.', 'Email us to correct something or to ask a question.'] },
  ],
};

const TERMS: { bn: Section[]; en: Section[] } = {
  bn: [
    { title: 'মালিকের দায়িত্ব', points: ['বাসা, ভাড়া ও ছবি সত্য হতে হবে। বদলালে অ্যাডমিন আবার দেখবেন।', 'বাসা খালি আছে কি না, সময়মতো জানাতে হবে। না জানালে বিজ্ঞাপন লুকানো হতে পারে।', 'বিকাশ বা নগদের টাকা নিজের অ্যাকাউন্টে দেখে তবেই নিশ্চিত করবেন।'] },
    { title: 'ভাড়াটিয়ার দায়িত্ব', points: ['সঠিক পরিচয় ও যোগাযোগের তথ্য দেবেন।', 'বাসা নিজে না দেখে টাকা পাঠাবেন না।', 'বুকিং অনুরোধে মালিক তিন দিনে উত্তর না দিলে সেটি বাতিল হয়ে যায়।'] },
    { title: 'StaySpace কী করে, কী করে না', points: ['আমরা মালিক ও ভাড়াটিয়াকে যুক্ত করি ও হিসাব রাখি। আমরা বাসার মালিক বা দালাল নই।', 'যাচাই চিহ্ন মানে পরিচয় দেখা হয়েছে। এটি বাসার মান বা কারও আচরণের নিশ্চয়তা নয়।', 'SOS বার্তা পাঠাতে ইন্টারনেট লাগে। জরুরি অবস্থায় আগে ৯৯৯ নম্বরে কল করুন।'] },
    { title: 'যা করা যাবে না', points: ['নকল বিজ্ঞাপন, অন্যের ছবি বা পরিচয় ব্যবহার, হয়রানি।', 'এমন হলে বিজ্ঞাপন বা অ্যাকাউন্ট বন্ধ করা হতে পারে।'] },
  ],
  en: [
    { title: 'Owners', points: ['The home, rent and photos must be true. Changes are checked again by an administrator.', 'Say in time whether the home is still free. Otherwise the listing may be hidden.', 'Confirm bKash or Nagad money only after you see it in your own account.'] },
    { title: 'Tenants', points: ['Give your correct identity and contact details.', 'Do not send money before you have seen the home yourself.', 'A booking request ends if the owner does not answer within three days.'] },
    { title: 'What StaySpace does and does not do', points: ['We connect owners and tenants and keep the records. We are not the owner or a broker.', 'A verified mark means an identity was checked. It does not promise the quality of a home or how somebody behaves.', 'An SOS message needs the internet. In an emergency call 999 first.'] },
    { title: 'Not allowed', points: ["Fake listings, using someone else's photos or identity, harassment.", 'Listings or accounts that do this may be closed.'] },
  ],
};

const LegalPage: React.FC<{ title: string; intro: string; sections: Section[]; other: { to: string; label: string } }> = ({ title, intro, sections, other }) => {
  usePageMeta(title, intro);
  return (
    <article className="mx-auto max-w-3xl px-4 sm:px-6 py-10 sm:py-14">
      <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">{title}</h1>
      <p className="mt-3 text-slate-600">{intro}</p>
      {sections.map((s) => (
        <section key={s.title} className="mt-8">
          <h2 className="text-lg font-bold text-slate-800">{s.title}</h2>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 text-slate-700">
            {s.points.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </section>
      ))}
      <Link to={other.to} className="mt-10 inline-block font-bold text-teal-700 hover:underline">
        {other.label}
      </Link>
    </article>
  );
};

export const PrivacyPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  return (
    <LegalPage
      title={isBn ? 'গোপনীয়তা নীতি' : 'Privacy policy'}
      intro={isBn ? 'StaySpace আপনার কোন তথ্য রাখে, কেন রাখে, আর কে দেখতে পারে।' : 'What StaySpace keeps about you, why, and who can see it.'}
      sections={isBn ? PRIVACY.bn : PRIVACY.en}
      other={{ to: '/terms', label: isBn ? 'ব্যবহারের শর্তাবলি' : 'Terms of service' }}
    />
  );
};

export const TermsPage: React.FC = () => {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  return (
    <LegalPage
      title={isBn ? 'ব্যবহারের শর্তাবলি' : 'Terms of service'}
      intro={isBn ? 'StaySpace ব্যবহার করলে এই নিয়মগুলো মানতে হবে।' : 'The rules for using StaySpace.'}
      sections={isBn ? TERMS.bn : TERMS.en}
      other={{ to: '/privacy', label: isBn ? 'গোপনীয়তা নীতি' : 'Privacy policy' }}
    />
  );
};
