/** Tools for people looking for a home, shown in the footer, the mobile menu and on the home page. */
export const toolLinks = (isBn: boolean) => [
  { to: '/roommates', label: isBn ? 'রুমমেট খুঁজুন' : 'Find a roommate', hint: isBn ? 'অভ্যাস মিলিয়ে ১০০-তে নম্বর' : 'A match score out of 100' },
  { to: '/rent-index', label: isBn ? 'এলাকার গড় ভাড়া' : 'Average rents', hint: isBn ? 'কোন এলাকায় ভাড়া কত' : 'What each area costs' },
  { to: '/neighborhood', label: isBn ? 'এলাকার প্রশ্নোত্তর' : 'Ask locals', hint: isBn ? 'পানি, গ্যাস, নিরাপত্তা' : 'Water, gas and safety' },
  { to: '/tenant-rights', label: isBn ? 'ভাড়াটিয়ার অধিকার' : 'Tenant rights', hint: isBn ? 'আইন সহজ বাংলায়, চিঠির নমুনা' : 'The law in plain words' },
  { to: '/areas', label: isBn ? 'এলাকা অনুযায়ী বাসা' : 'Homes by area', hint: isBn ? 'এলাকা বেছে বাসা দেখুন' : 'Browse by area' },
  { to: '/visits', label: isBn ? 'বাসা দেখার সময়' : 'My visits', hint: isBn ? 'বুক করা সময় ও ক্যালেন্ডার' : 'Booked times and calendar' },
];
