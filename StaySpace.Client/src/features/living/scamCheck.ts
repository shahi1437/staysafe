export interface ScamSign {
  id: string;
  weight: number;
  bn: string;
  en: string;
  found: string;
}

const MONEY = '(?:bkash|b-kash|nagad|rocket|advance|booking money|বিকাশ|নগদে|রকেট|অগ্রিম|এডভান্স|অ্যাডভান্স|বুকিং মানি|টাকা)';

const RULES: { id: string; weight: number; test: RegExp; bn: string; en: string }[] = [
  {
    id: 'before-visit', weight: 3,
    test: new RegExp(`${MONEY}[^.।\\n]{0,40}(?:before|first|আগে|তারপর|পরে দেখ)|(?:দেখার|দেখতে আসার|visit|seeing)[^.।\\n]{0,20}(?:আগে|before)[^.।\\n]{0,40}${MONEY}|না দেখে|without (?:visit|seeing)`, 'i'),
    bn: 'বাসা দেখার আগে টাকা চাওয়া হচ্ছে', en: 'Money is asked before a visit',
  },
  {
    id: 'send', weight: 2,
    test: /(?:send|pay|transfer)[^.।\n]{0,30}(?:bkash|nagad|rocket|money|tk|৳)|(?:বিকাশ|নগদ|রকেট)[^.।\n]{0,30}(?:পাঠা|করুন|করেন|দেন|দিন|সেন্ড)|টাকা[^.।\n]{0,15}(?:পাঠা|সেন্ড)/i,
    bn: 'মোবাইল ব্যাংকিংয়ে টাকা পাঠাতে বলা হচ্ছে', en: 'You are told to send mobile money',
  },
  {
    id: 'code', weight: 4, test: /\b(?:otp|pin|password|verification code)\b|ওটিপি|পিন (?:কোড|নম্বর|নাম্বার|দিন|দেন)|পাসওয়ার্ড|ভেরিফিকেশন কোড/i,
    bn: 'OTP, পিন বা পাসওয়ার্ড চাওয়া হচ্ছে। কোনো মালিকের এটি দরকার নেই।', en: 'It asks for a code, PIN or password. No owner needs this.',
  },
  {
    id: 'hurry', weight: 1, test: /(?:today only|right now|immediately|urgent|hurry|last chance|other (?:people|party))|আজকেই|আজই|এখনই|এখুনি|তাড়াতাড়ি|অন্য (?:পার্টি|কেউ|লোক)|নাহলে চলে যাবে|না হলে চলে যাবে/i,
    bn: 'তাড়াহুড়া করানো হচ্ছে', en: 'It puts you under time pressure',
  },
  {
    id: 'absent', weight: 2, test: /(?:abroad|out of (?:the )?country|overseas|courier the key)|বিদেশে|দেশের বাইরে|প্রবাসে|কুরিয়ারে? চাবি|চাবি কুরিয়ার/i,
    bn: 'মালিক নাকি দেশের বাইরে, তাই দেখা করবেন না', en: 'The owner is supposedly abroad and cannot meet',
  },
  {
    id: 'documents', weight: 2, test: /(?:nid|passport|card) (?:photo|picture|copy|number)|(?:এনআইডি|ভোটার আইডি|আইডি কার্ড|কার্ডের)[^.।\n]{0,20}(?:ছবি|কপি|নম্বর|নাম্বার)/i,
    bn: 'দেখা হওয়ার আগেই NID বা কার্ডের তথ্য চাওয়া হচ্ছে', en: 'It asks for your NID or card details in a message',
  },
  { id: 'link', weight: 1, test: /https?:\/\/(?!(?:www\.)?staysafe-bd\.vercel\.app)\S+|\b(?:bit\.ly|tinyurl|t\.me)\b/i, bn: 'অচেনা লিংক আছে', en: 'It contains an unknown link' },
];

/** Looks for phrases only. Nothing is sent anywhere, and finding nothing does not prove that a message is honest. */
export function checkMessage(text: string): { signs: ScamSign[]; level: 'none' | 'some' | 'high' } {
  const signs = RULES.flatMap(({ test, ...rule }) => {
    const found = text.match(test)?.[0];
    return found ? [{ ...rule, found: found.trim() }] : [];
  });
  const score = signs.reduce((sum, s) => sum + s.weight, 0);
  return { signs, level: score >= 3 ? 'high' : score > 0 ? 'some' : 'none' };
}
