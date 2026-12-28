/**
 * Photos and extra sample listings.
 *
 * The first set adds more pictures to the sample homes that came with the site.
 * The second set adds more homes, so the map and the listing pages look full.
 * Every picture is a real photo on the image host.
 */

const photo = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

const EXTERIOR = [
  photo('1564013799919-ab600027ffc6'),
  photo('1580587771525-78b9dba3b914'),
  photo('1600585154340-be6161a56a0c'),
  photo('1582268611958-ebfd161ef9cf'),
];
const LIVING = [
  photo('1502672260266-1c1ef2d93688'),
  photo('1522708323590-d24dbb6b0267'),
  photo('1600210492486-724fe5c67fb0'),
  photo('1616486338812-3dadae4b4ace'),
];
const KITCHEN = [photo('1556909114-f6e7ad7d3136'), photo('1600489000022-c2086d79f9d4')];
const BEDROOM = [
  photo('1616594039964-ae9021a400a0'),
  photo('1616627561950-9f746e330187'),
  photo('1560185007-cde436f6a4d0'),
];
const BATHROOM = [photo('1552321554-5fefe8c9ef14'), photo('1620626011761-996317b8d101')];
const OFFICE = [
  photo('1497366754035-f200968a6e72'),
  photo('1524758631624-e2822e304c36'),
  photo('1497366216548-37526070297c'),
];
const SHOP = [photo('1441986300917-64674bd600d8')];
const LAND = [photo('1500382017468-9049fed747ef'), photo('1500534623283-312aade485b7')];

const HOME_SET = [
  EXTERIOR[0], LIVING[0], KITCHEN[0], BEDROOM[0], BATHROOM[0],
];

/** More pictures for the homes that the site already has. Keyed by listing title. */
export const SAMPLE_PHOTOS: Record<string, string[]> = {
  'Modern Apartment in Bole': [EXTERIOR[1], LIVING[1], KITCHEN[0], BEDROOM[1], BATHROOM[0]],
  'Luxury Villa in CMC': [EXTERIOR[0], LIVING[2], KITCHEN[1], BEDROOM[0], BATHROOM[1]],
  'Two Bedroom Rental in Sarbet': [EXTERIOR[2], LIVING[0], KITCHEN[0], BEDROOM[2]],
  'Commercial Space in Kazanchis': [OFFICE[0], OFFICE[2], OFFICE[1]],
  'Family House in Gerji': [EXTERIOR[3], LIVING[3], KITCHEN[1], BEDROOM[1]],
  'Office Floor in Kazanchis Business District': [OFFICE[1], OFFICE[0], OFFICE[2]],
  'Studio Apartment in Ayat': [EXTERIOR[1], LIVING[3], KITCHEN[0]],
  'Land for Sale in Legetafo': [LAND[0], LAND[1], EXTERIOR[2]],
  'Penthouse in Old Airport': [EXTERIOR[0], LIVING[2], KITCHEN[1], BEDROOM[0], BATHROOM[1]],
  'Three Bedroom Rental in CMC': [EXTERIOR[2], LIVING[1], KITCHEN[0], BEDROOM[2], BATHROOM[0]],
  'G+1 House in Summit': [EXTERIOR[3], LIVING[0], KITCHEN[1], BEDROOM[1]],
  'Retail Shop in Merkato': [SHOP[0], OFFICE[2], OFFICE[1]],
};

export type SampleProperty = {
  title: string;
  description: string;
  property_type: string;
  listing_type: 'sale' | 'rent';
  price: number;
  bedrooms: number;
  bathrooms: number;
  area_sqm: number;
  address: string;
  sub_city: string;
  lat: number;
  lng: number;
  features: string[];
  images: string[];
  tour_url?: string | null;
  /** The agent who posts this home. */
  agent: string;
  featured: number;
  /** How many days ago the home was posted. */
  daysAgo: number;
};

/** New homes for the sample data. The places are real spots in Addis Ababa. */
export const EXTRA_PROPERTIES: SampleProperty[] = [
  {
    title: 'Two Bedroom Apartment in Bole Bulbula',
    description:
      'Quiet apartment on the third floor with a wide living room and a balcony that looks over the compound. The building has a lift, a guard and a shared water tank. Shops and the light rail stop are a short walk away.',
    property_type: 'apartment',
    listing_type: 'rent',
    price: 42000,
    bedrooms: 2,
    bathrooms: 2,
    area_sqm: 110,
    address: 'Bole Bulbula, near the ring road',
    sub_city: 'Bole',
    lat: 9.0095,
    lng: 38.7892,
    features: ['Parking', 'Elevator', 'Security', 'Water tank'],
    images: [EXTERIOR[1], LIVING[1], KITCHEN[0], BEDROOM[1]],
    agent: 'abebe@addisbalebet.com',
    featured: 1,
    daysAgo: 2,
  },
  {
    title: 'Family Villa in Sarbet',
    description:
      'Large villa with five bedrooms, a private garden and a wide parking area. The house has a modern kitchen, a store room and a separate room for staff. The street is calm and close to schools and the Sarbet roundabout.',
    property_type: 'villa',
    listing_type: 'sale',
    price: 38000000,
    bedrooms: 5,
    bathrooms: 5,
    area_sqm: 480,
    address: 'Sarbet, behind the French Lycee',
    sub_city: 'Sarbet',
    lat: 8.9996,
    lng: 38.739,
    features: ['Garden', 'Parking', 'Staff quarters', 'Security'],
    images: [EXTERIOR[0], LIVING[2], KITCHEN[1], BEDROOM[0], BATHROOM[1]],
    agent: 'bethlehem@addisbalebet.com',
    featured: 1,
    daysAgo: 4,
  },
  {
    title: 'Three Bedroom Apartment in CMC Mebrat',
    description:
      'New apartment with three bedrooms and a big living room. The kitchen is fitted and the two bathrooms have hot water. The compound has parking, a guard and a generator for common areas.',
    property_type: 'apartment',
    listing_type: 'sale',
    price: 12500000,
    bedrooms: 3,
    bathrooms: 2,
    area_sqm: 150,
    address: 'CMC Mebrat, near the main road',
    sub_city: 'CMC',
    lat: 9.0258,
    lng: 38.839,
    features: ['Parking', 'Generator', 'Security', 'Balcony'],
    images: [EXTERIOR[2], LIVING[0], KITCHEN[0], BEDROOM[2]],
    agent: 'abebe@addisbalebet.com',
    featured: 0,
    daysAgo: 6,
  },
  {
    title: 'Four Bedroom Rental House in Yeka Abado',
    description:
      'Two storey house in a growing area with a small garden and a paved compound. Four bedrooms, a separate kitchen and a guest toilet. Water comes from the city line and a backup tank.',
    property_type: 'house',
    listing_type: 'rent',
    price: 65000,
    bedrooms: 4,
    bathrooms: 3,
    area_sqm: 240,
    address: 'Yeka Abado, near the condominium site',
    sub_city: 'Yeka',
    lat: 9.045,
    lng: 38.835,
    features: ['Garden', 'Parking', 'Water tank'],
    images: [EXTERIOR[3], LIVING[3], KITCHEN[1], BEDROOM[1]],
    agent: 'daniel@addisbalebet.com',
    featured: 0,
    daysAgo: 8,
  },
  {
    title: 'Commercial Building in Wollo Sefer',
    description:
      'Three floors of office space on a main road, with a lift, a wide entrance and parking at the back. Good for a company head office, a clinic or a training centre. Backup power is already installed.',
    property_type: 'commercial',
    listing_type: 'rent',
    price: 220000,
    bedrooms: 0,
    bathrooms: 3,
    area_sqm: 300,
    address: 'Wollo Sefer, near the Ring Road',
    sub_city: 'Kirkos',
    lat: 9.0104,
    lng: 38.756,
    features: ['Elevator', 'Parking', 'Generator', 'Road frontage'],
    images: [OFFICE[0], OFFICE[1], OFFICE[2]],
    agent: 'sara@addisbalebet.com',
    featured: 1,
    daysAgo: 10,
  },
  {
    title: 'Two Bedroom Apartment in Jemo',
    description:
      'Affordable apartment in a finished condominium block. Two bedrooms, one bathroom and a kitchen with space for a dining table. The site has a school, shops and a bus line to the city centre.',
    property_type: 'apartment',
    listing_type: 'sale',
    price: 7800000,
    bedrooms: 2,
    bathrooms: 1,
    area_sqm: 95,
    address: 'Jemo 1, near the condominium school',
    sub_city: 'Nifas Silk-Lafto',
    lat: 8.966,
    lng: 38.735,
    features: ['Parking', 'Water tank', 'Security'],
    images: [EXTERIOR[1], LIVING[1], KITCHEN[0], BEDROOM[2]],
    agent: 'daniel@addisbalebet.com',
    featured: 0,
    daysAgo: 12,
  },
  {
    title: '600 Square Metre Plot in Yeka Bole',
    description:
      'Flat plot with a clean title deed and a wide access road. The land is ready for a private house or a small apartment block. Electricity and water lines pass near the plot.',
    property_type: 'land',
    listing_type: 'sale',
    price: 6500000,
    bedrooms: 0,
    bathrooms: 0,
    area_sqm: 600,
    address: 'Yeka, near Borales road',
    sub_city: 'Yeka',
    lat: 9.062,
    lng: 38.9,
    features: ['Title deed', 'Access road', 'Flat land'],
    images: [LAND[0], LAND[1], EXTERIOR[2]],
    agent: 'bethlehem@addisbalebet.com',
    featured: 0,
    daysAgo: 14,
  },
  {
    title: 'G+2 House in Atkilt Tera',
    description:
      'Tall family house with six bedrooms over three floors and a shop space on the ground floor. The compound has parking for two cars and a small store. Good for a family that also runs a business from home.',
    property_type: 'house',
    listing_type: 'sale',
    price: 28000000,
    bedrooms: 6,
    bathrooms: 5,
    area_sqm: 380,
    address: 'Atkilt Tera, near the main market',
    sub_city: 'Addis Ketema',
    lat: 9.04,
    lng: 38.733,
    features: ['Parking', 'Shop space', 'Water tank'],
    images: [EXTERIOR[0], LIVING[0], KITCHEN[1], BEDROOM[0], BATHROOM[0]],
    agent: 'sara@addisbalebet.com',
    featured: 0,
    daysAgo: 16,
  },
  {
    title: 'Penthouse Rental in Olympia',
    description:
      'Top floor home with four bedrooms, a roof terrace and a private lift entrance. Fully furnished with a modern kitchen. The building has a guard, parking and a generator.',
    property_type: 'apartment',
    listing_type: 'rent',
    price: 130000,
    bedrooms: 4,
    bathrooms: 3,
    area_sqm: 280,
    address: 'Olympia, near the stadium road',
    sub_city: 'Bole',
    lat: 9.015,
    lng: 38.77,
    features: ['Furnished', 'Roof terrace', 'Elevator', 'Parking', 'Generator'],
    images: [EXTERIOR[2], LIVING[2], KITCHEN[0], BEDROOM[1], BATHROOM[1]],
    tour_url: 'https://www.youtube.com/embed/9No-FiEInLA',
    agent: 'bethlehem@addisbalebet.com',
    featured: 1,
    daysAgo: 18,
  },
  {
    title: 'Studio Apartment in Hayahulet',
    description:
      'Small studio with a kitchenette and a clean bathroom, good for one person or a student. The building is close to the Hayahulet road and many cafes, banks and shops.',
    property_type: 'apartment',
    listing_type: 'rent',
    price: 18000,
    bedrooms: 1,
    bathrooms: 1,
    area_sqm: 42,
    address: 'Hayahulet, near the main road',
    sub_city: 'Sarbet',
    lat: 9.013,
    lng: 38.748,
    features: ['Security', 'Water tank'],
    images: [EXTERIOR[1], LIVING[3], KITCHEN[0]],
    agent: 'abebe@addisbalebet.com',
    featured: 0,
    daysAgo: 20,
  },
  {
    title: 'Three Bedroom Apartment in Gerji Mebrat',
    description:
      'Bright apartment with three bedrooms and two bathrooms. The living room opens to a balcony, and the kitchen has a store corner. Parking and a guard are part of the compound.',
    property_type: 'apartment',
    listing_type: 'sale',
    price: 11500000,
    bedrooms: 3,
    bathrooms: 2,
    area_sqm: 135,
    address: 'Gerji Mebrat, near the imperial hotel road',
    sub_city: 'Bole',
    lat: 9.018,
    lng: 38.818,
    features: ['Parking', 'Balcony', 'Security'],
    images: HOME_SET,
    agent: 'daniel@addisbalebet.com',
    featured: 0,
    daysAgo: 22,
  },
  {
    title: 'Six Bedroom Villa in Old Airport',
    description:
      'Big villa on a quiet street with a garden, a pool corner and a wide parking area. Six bedrooms, a large kitchen and two living rooms. A good home for a large family or an embassy office.',
    property_type: 'villa',
    listing_type: 'sale',
    price: 55000000,
    bedrooms: 6,
    bathrooms: 5,
    area_sqm: 700,
    address: 'Old Airport, near the embassies',
    sub_city: 'Nifas Silk-Lafto',
    lat: 8.987,
    lng: 38.735,
    features: ['Garden', 'Parking', 'Staff quarters', 'Security'],
    images: [photo('1613490493576-7fde63acd811'), LIVING[2], KITCHEN[1], BEDROOM[0], BATHROOM[1]],
    agent: 'bethlehem@addisbalebet.com',
    featured: 1,
    daysAgo: 25,
  },
];
