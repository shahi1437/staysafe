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
      { name: 'Dhanmondi', landmark: 'Central Residential, Hospitals & Office Belt' },
      { name: 'Uttara (Sec 1-14)', landmark: 'Metro Rail, Family Flats & Airport Corridor' },
      { name: 'Bashundhara R/A', landmark: 'Corporate Offices, Family & Mixed Housing' },
      { name: 'Mirpur-2 / Mirpur-10', landmark: 'Metro Rail Corridor, Flats & Bachelor Homes' },
      { name: 'Ashulia / Savar', landmark: 'Commercial, Industrial & Residential Belt' },
      { name: 'Farmgate / Tejgaon', landmark: 'Central Transit, Offices & Commercial Hub' },
    ],
  },
  {
    division: 'Chattogram',
    districts: ['Chattogram', "Cox's Bazar", 'Cumilla', 'Feni', 'Noakhali', 'Brahmanbaria', 'Chandpur', 'Lakshmipur', 'Khagrachhari', 'Rangamati', 'Bandarban'],
    popularHubs: [
      { name: 'GEC / Nasirabad', landmark: 'Prime City Residential, Hospitals & Transit' },
      { name: 'Agrabad / Halishahar', landmark: 'Port Commercial Zone & Family Apartments' },
      { name: 'Chawkbazar', landmark: 'Central City Flats, Mess & Colleges' },
      { name: 'Muradpur / Bahaddarhat', landmark: 'Eastern Transit & Residential Hub' },
      { name: 'Kotbari (Cumilla)', landmark: 'Cumilla Residential & Institutional Zone' },
    ],
  },
  {
    division: 'Rajshahi',
    districts: ['Rajshahi', 'Bogura', 'Pabna', 'Sirajganj', 'Naogaon', 'Natore', 'Chapai Nawabganj', 'Joypurhat'],
    popularHubs: [
      { name: 'Shaheb Bazar', landmark: 'City Center Apartments, Markets & Offices' },
      { name: 'Binodpur / Kazla', landmark: 'Residential Flats, Hostels & Transit Corridor' },
      { name: 'Talaimari', landmark: 'Padma Riverfront Residential Belt' },
      { name: 'Lakshmipur', landmark: 'Medical Hub & Family Housing' },
      { name: 'Shatmatha (Bogura)', landmark: 'Commercial City Center & Residential Hub' },
    ],
  },
  {
    division: 'Sylhet',
    districts: ['Sylhet', 'Moulvibazar', 'Habiganj', 'Sunamganj'],
    popularHubs: [
      { name: 'Zindabazar / Amberkhana', landmark: 'Central City Business & Residential Hub' },
      { name: 'Shahjalal Upashahar', landmark: 'Planned Family Apartments & Housing' },
      { name: 'Akhalia', landmark: 'Western Highway Residential & Study Belt' },
      { name: 'Subidbazar', landmark: 'Mixed Residential, Flats & Offices' },
    ],
  },
  {
    division: 'Khulna',
    districts: ['Khulna', 'Jashore', 'Kushtia', 'Satkhira', 'Bagerhat', 'Chuadanga', 'Jhenaidah', 'Magura', 'Meherpur', 'Narail'],
    popularHubs: [
      { name: 'Sonadanga', landmark: 'Central Khulna Apartments & Bus Terminal Hub' },
      { name: 'Khalishpur / Daulatpur', landmark: 'Industrial, Residential & Living Quarters' },
      { name: 'Gollamari / Zero Point', landmark: 'Southern Highway Residential Zone' },
      { name: 'Jashore Town', landmark: 'Commercial & IT Park Residential Belt' },
    ],
  },
  {
    division: 'Mymensingh',
    districts: ['Mymensingh', 'Jamalpur', 'Netrokona', 'Sherpur'],
    popularHubs: [
      { name: 'Town Hall / Ganginar Par', landmark: 'Central City Flats, Offices & Markets' },
      { name: 'Charpara', landmark: 'Medical Center & Mixed Residential Hub' },
      { name: 'Kewatkhali / Sutiakhali', landmark: 'Brahmaputra Side & Residential Belt' },
    ],
  },
  {
    division: 'Barishal',
    districts: ['Barishal', 'Bhola', 'Jhalokati', 'Patuakhali', 'Pirojpur', 'Barguna'],
    popularHubs: [
      { name: 'Band Road / Sadar Road', landmark: 'Central City, River Port & Family Homes' },
      { name: 'Rupatali', landmark: 'Southern Highway Residential & Living Belt' },
      { name: 'Nathullabad', landmark: 'Transit Terminal & Shared Living Hub' },
    ],
  },
  {
    division: 'Rangpur',
    districts: ['Rangpur', 'Dinajpur', 'Gaibandha', 'Kurigram', 'Lalmonirhat', 'Nilphamari', 'Panchagarh', 'Thakurgaon'],
    popularHubs: [
      { name: 'Jahaj Company / Dhap', landmark: 'Central City Flats, Hospitals & Markets' },
      { name: 'Park Mor / Modern Mor', landmark: 'Southern Corridor & Residential Hub' },
      { name: 'Dinajpur Town', landmark: 'Northern Commercial & Residential Zone' },
    ],
  },
];

export const ALL_DIVISIONS = BANGLADESH_DIVISIONS.map((d) => d.division);

export const TOP_POPULAR_HUBS = [
  { label: 'Dhanmondi & Lalmatia', city: 'Dhaka', division: 'Dhaka', tag: 'Dhanmondi' },
  { label: 'Uttara (Sectors 1-14)', city: 'Dhaka', division: 'Dhaka', tag: 'Uttara' },
  { label: 'Mirpur & Metro Corridor', city: 'Dhaka', division: 'Dhaka', tag: 'Mirpur' },
  { label: 'Bashundhara & Badda', city: 'Dhaka', division: 'Dhaka', tag: 'Bashundhara' },
  { label: 'GEC, Agrabad & Nasirabad', city: 'Chattogram', division: 'Chattogram', tag: 'Chattogram' },
  { label: 'Zindabazar & Upashahar', city: 'Sylhet', division: 'Sylhet', tag: 'Sylhet' },
  { label: 'Shaheb Bazar & Binodpur', city: 'Rajshahi', division: 'Rajshahi', tag: 'Rajshahi' },
  { label: 'Sonadanga & Zero Point', city: 'Khulna', division: 'Khulna', tag: 'Khulna' },
];
