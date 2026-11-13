export interface DivisionData {
  division: string;
  districts: string[];
  popularHubs: { name: string; landmark: string }[];
}

export const BANGLADESH_DIVISIONS: DivisionData[] = [
  {
    division: 'Dhaka',
    districts: ['Dhaka', 'Gazipur', 'Savar / Ashulia', 'Narayanganj', 'Tangail', 'Manikganj', 'Narsingdi', 'Faridpur', 'Gopalganj', 'Kishoreganj', 'Madaripur', 'Munshiganj', 'Rajbari', 'Shariatpur'],
    popularHubs: [
      { name: 'Dhanmondi', landmark: 'DIU Dhanmondi / State Univ / City College' },
      { name: 'Ashulia / Savar', landmark: 'Daffodil Smart City (DIU Permanent Campus) / JU' },
      { name: 'Bashundhara R/A', landmark: 'NSU / IUB / AIUB Campuses' },
      { name: 'Mirpur-2 / Mirpur-10', landmark: 'BUBT / Mirpur Commerce College' },
      { name: 'Uttara (Sec 1-14)', landmark: 'IUT / Uttara University' },
      { name: 'Farmgate / Tejgaon', landmark: 'Coaching Belt / Green University' },
    ],
  },
  {
    division: 'Chattogram',
    districts: ['Chattogram', 'Cox\'s Bazar', 'Cumilla', 'Feni', 'Noakhali', 'Brahmanbaria', 'Chandpur', 'Lakshmipur', 'Khagrachhari', 'Rangamati', 'Bandarban'],
    popularHubs: [
      { name: '2 No Gate / GEC', landmark: 'CU Shuttle Stoppage / Chittagong Medical' },
      { name: 'Chawkbazar', landmark: 'Chittagong College / Mohsin College' },
      { name: 'Muradpur / Bahaddarhat', landmark: 'IIUC / Premier University Hub' },
      { name: 'Raozan / CUET Area', landmark: 'CUET Engineering Campus' },
      { name: 'Kotbari (Cumilla)', landmark: 'Comilla University / BARD' },
    ],
  },
  {
    division: 'Rajshahi',
    districts: ['Rajshahi', 'Bogura', 'Pabna', 'Sirajganj', 'Naogaon', 'Natore', 'Chapai Nawabganj', 'Joypurhat'],
    popularHubs: [
      { name: 'Binodpur', landmark: 'Rajshahi University (RU) Main Gate' },
      { name: 'Kazla', landmark: 'RUET & RU Kazla Gate' },
      { name: 'Talaimari', landmark: 'RU & Varendra University Hub' },
      { name: 'Lakshmipur', landmark: 'Rajshahi Medical College (RMC)' },
      { name: 'Shatmatha (Bogura)', landmark: 'Govt. Azizul Haque College Hub' },
    ],
  },
  {
    division: 'Sylhet',
    districts: ['Sylhet', 'Moulvibazar', 'Habiganj', 'Sunamganj'],
    popularHubs: [
      { name: 'Akhalia', landmark: 'Shahjalal University (SUST) Main Gate' },
      { name: 'Subidbazar', landmark: 'Sylhet Engineering & Leading University' },
      { name: 'Tilagarh', landmark: 'Sylhet Agricultural University / MC College' },
      { name: 'Amberkhana', landmark: 'Central Sylhet Coaching & Study Hub' },
    ],
  },
  {
    division: 'Khulna',
    districts: ['Khulna', 'Jashore', 'Kushtia', 'Satkhira', 'Bagerhat', 'Chuadanga', 'Jhenaidah', 'Magura', 'Meherpur', 'Narail'],
    popularHubs: [
      { name: 'Gollamari / Zero Point', landmark: 'Khulna University (KU) Campus' },
      { name: 'Fulbarigate', landmark: 'KUET Engineering Campus' },
      { name: 'Shonadanga', landmark: 'Central Khulna Bachelor Mess Belt' },
      { name: 'Shadhinota Shoroni (Kushtia)', landmark: 'Islamic University (IU)' },
    ],
  },
  {
    division: 'Mymensingh',
    districts: ['Mymensingh', 'Jamalpur', 'Netrokona', 'Sherpur'],
    popularHubs: [
      { name: 'Shesh Mor / Sutiakhali', landmark: 'Bangladesh Agricultural University (BAU)' },
      { name: 'Charpara', landmark: 'Mymensingh Medical College (MMC)' },
      { name: 'Ganginar Par', landmark: 'Ananda Mohan College Belt' },
    ],
  },
  {
    division: 'Barishal',
    districts: ['Barishal', 'Bhola', 'Jhalokati', 'Patuakhali', 'Pirojpur', 'Barguna'],
    popularHubs: [
      { name: 'Kornokathi', landmark: 'University of Barishal (BU)' },
      { name: 'Band Road / Rupatali', landmark: 'Sher-e-Bangla Medical College (SBMC)' },
      { name: 'Dumduma (Patuakhali)', landmark: 'PSTU Campus Belt' },
    ],
  },
  {
    division: 'Rangpur',
    districts: ['Rangpur', 'Dinajpur', 'Gaibandha', 'Kurigram', 'Lalmonirhat', 'Nilphamari', 'Panchagarh', 'Thakurgaon'],
    popularHubs: [
      { name: 'Park Mor / Lalbagh', landmark: 'Begum Rokeya University (BRUR) / Carmichael College' },
      { name: 'Dhap', landmark: 'Rangpur Medical College' },
      { name: 'Basherhat (Dinajpur)', landmark: 'HSTU Science & Tech University' },
    ],
  },
];

export const ALL_DIVISIONS = BANGLADESH_DIVISIONS.map((d) => d.division);

export const TOP_CAMPUS_HUBS = [
  { label: 'Daffodil Smart City (DIU Ashulia)', city: 'Savar / Ashulia', division: 'Dhaka', tag: 'Near DIU' },
  { label: 'Rajshahi University (Binodpur/Kazla)', city: 'Rajshahi', division: 'Rajshahi', tag: 'Near RU/RUET' },
  { label: 'Chittagong University (2 No Gate / GEC)', city: 'Chattogram', division: 'Chattogram', tag: 'Near CU/CUET' },
  { label: 'Shahjalal University (Akhalia/SUST)', city: 'Sylhet', division: 'Sylhet', tag: 'Near SUST' },
  { label: 'Dhanmondi Education Hub', city: 'Dhaka', division: 'Dhaka', tag: 'Dhanmondi' },
  { label: 'Bashundhara Private Univ Belt', city: 'Dhaka', division: 'Dhaka', tag: 'Bashundhara (NSU/AIUB)' },
  { label: 'Khulna University (KU / KUET)', city: 'Khulna', division: 'Khulna', tag: 'Near KUET' },
  { label: 'BAU Campus (Mymensingh)', city: 'Mymensingh', division: 'Mymensingh', tag: 'Near BAU' },
];

