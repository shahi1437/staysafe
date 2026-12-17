/** Tools for people looking for a home, shown in the footer, the mobile menu and on the home page. */
export const toolLinks = (isBn: boolean) => [
  { to: '/wanted', label: isBn ? 'বাসা চাই' : 'Home wanted', hint: isBn ? 'চাহিদা লিখুন, মালিক আপনাকে খুঁজবেন' : 'Say what you need, owners answer' },
  { to: '/together', label: isBn ? 'দল বেঁধে বাসা' : 'Rent together', hint: isBn ? 'অচেনাদের নিয়ে দল গড়ে ফ্ল্যাট' : 'Form a group for a whole flat' },
  { to: '/seat-swap', label: isBn ? 'সিট বদল' : 'Seat swap', hint: isBn ? 'পছন্দের এলাকার সিটের সঙ্গে' : 'Trade with somebody in your area' },
  { to: '/visit-buddy', label: isBn ? 'বাসা দেখার সঙ্গী' : 'Visit buddy', hint: isBn ? 'দূরে থাকলে কেউ দেখে দেবেন' : 'Somebody looks at it for you' },
  { to: '/coming-soon', label: isBn ? 'শিগগির খালি হবে' : 'Free soon', hint: isBn ? 'খালি হওয়ার আগেই নাম লেখান' : 'Get in line before a home is empty' },
  { to: '/fit', label: isBn ? 'কোন এলাকায় খরচ কম' : 'Cheapest area for you', hint: isBn ? 'ভাড়া আর যাতায়াত মিলিয়ে' : 'Rent and travel together' },
  { to: '/check-message', label: isBn ? 'মেসেজটি কি প্রতারণা?' : 'Is this a scam?', hint: isBn ? 'পেস্ট করে সন্দেহজনক কথা দেখুন' : 'Paste a message and see' },
  { to: '/moving', label: isBn ? 'বাসা বদলের সহকারী' : 'Moving helper', hint: isBn ? 'কাজের তালিকা, ভাগে পিকআপ' : 'Checklist and shared vans' },
  { to: '/mess', label: isBn ? 'মেসের হিসাব' : 'Mess manager', hint: isBn ? 'মিল, বাজার ও মাস শেষের হিসাব' : 'Meals, shopping and who owes what' },
  { to: '/near/diu', label: isBn ? 'ক্যাম্পাসের কাছে বাসা' : 'Homes near campus', hint: isBn ? 'DIU, DU, BUET, NSU, JU' : 'DIU, DU, BUET, NSU, JU' },
  { to: '/roommates', label: isBn ? 'রুমমেট খুঁজুন' : 'Find a roommate', hint: isBn ? 'অভ্যাস মিলিয়ে ১০০-তে নম্বর' : 'A match score out of 100' },
  { to: '/rent-index', label: isBn ? 'এলাকার গড় ভাড়া' : 'Average rents', hint: isBn ? 'কোন এলাকায় ভাড়া কত' : 'What each area costs' },
  { to: '/neighborhood', label: isBn ? 'এলাকার প্রশ্নোত্তর' : 'Ask locals', hint: isBn ? 'পানি, গ্যাস, নিরাপত্তা' : 'Water, gas and safety' },
  { to: '/tenant-rights', label: isBn ? 'ভাড়াটিয়ার অধিকার' : 'Tenant rights', hint: isBn ? 'আইন সহজ বাংলায়, চিঠির নমুনা' : 'The law in plain words' },
  { to: '/areas', label: isBn ? 'এলাকা অনুযায়ী বাসা' : 'Homes by area', hint: isBn ? 'এলাকা বেছে বাসা দেখুন' : 'Browse by area' },
  { to: '/visits', label: isBn ? 'বাসা দেখার সময়' : 'My visits', hint: isBn ? 'বুক করা সময় ও ক্যালেন্ডার' : 'Booked times and calendar' },
];
