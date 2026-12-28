/**
 * A short guide for each sub city.
 *
 * The words here are general, stable facts about the area, not an official
 * report. The numbers on the page (price, count) come from our own listings.
 */

export type AreaInfo = {
  name: string;
  summary: string;
  bestFor: string;
  /** The usual ways people move around the area. */
  gettingAround: string[];
  schools: string[];
  health: string[];
  everyday: string[];
  /** About how far the area is from Bole International Airport, by road. */
  airportKm: number;
};

const ADDIS: AreaInfo = {
  name: 'Addis Ababa',
  summary:
    'Addis Ababa is the capital of Ethiopia. It has a mix of old villas, new apartment blocks and busy markets. Most offices, embassies and shops are in the city centre and in Bole.',
  bestFor: 'People who want to be close to work, shops and transport.',
  gettingAround: ['Light rail line on the main north-south road', 'Many minibuses and blue taxis', 'Ride apps in most parts of the city'],
  schools: ['Private and public schools in every sub city', 'Several international schools near Bole and Sarbet'],
  health: ['Public hospitals and many private clinics', 'Chemist shops open late in the main areas'],
  everyday: ['Supermarkets and open markets in each sub city', 'Banks, cafés and restaurants in the centre'],
  airportKm: 6,
};

export const AREA_INFO: Record<string, AreaInfo> = {
  Bole: {
    name: 'Bole',
    summary:
      'Bole is a busy business and shopping area in the east of the city. It holds Bole International Airport, the main embassy roads, large malls and many offices. Streets are paved and lit, and new apartment blocks keep coming.',
    bestFor: 'People who travel often and want shops, offices and restaurants close by.',
    gettingAround: ['Bole Road to the city centre', 'Short drive to Bole International Airport', 'Many taxis and ride app cars'],
    schools: ['Private schools near Bole Road', 'International schools in the embassy area'],
    health: ['Private hospitals near Bole Road', 'Clinics and chemists along the main road'],
    everyday: ['Large malls and supermarkets', 'Cafés and restaurants on Bole Road', 'Banks and currency exchange'],
    airportKm: 3,
  },
  CMC: {
    name: 'CMC',
    summary:
      'CMC is a calm residential area in the east, near the ring road. It is known for large villas, walled compounds and wide streets. Most homes sit in quiet blocks away from the main road.',
    bestFor: 'Families who want space, quiet streets and a big house.',
    gettingAround: ['Easy link to the ring road', 'Car or taxi is the usual choice', 'Minibuses on the main road'],
    schools: ['Private schools inside CMC', 'Several schools a short drive away in Bole'],
    health: ['Clinics inside the area', 'Private hospitals a short drive away'],
    everyday: ['Small shops and supermarkets', 'Gyms and cafés', 'Fuel stations on the ring road'],
    airportKm: 12,
  },
  Kirkos: {
    name: 'Kirkos',
    summary:
      'Kirkos sits in the centre of the city. It holds Meskel Square, Wello Sefer and a mix of offices, shops and homes. It is busy in the day and well linked to every other sub city.',
    bestFor: 'People who work in the centre and want a short trip to work.',
    gettingAround: ['Close to Meskel Square', 'Light rail and many minibuses', 'Blue taxis on every main road'],
    schools: ['Schools inside the area', 'Several colleges near Meskel Square'],
    health: ['Hospitals near the centre', 'Many clinics and chemists'],
    everyday: ['Wello Sefer shops', 'Open markets and supermarkets', 'Banks and offices'],
    airportKm: 6,
  },
  Yeka: {
    name: 'Yeka',
    summary:
      'Yeka is in the east and reaches up the hills near Entoto. The air is cooler and the views are wide. The lower parts hold new apartment blocks, and the upper parts hold older homes and green land.',
    bestFor: 'People who like quiet streets, cooler air and hill views.',
    gettingAround: ['Main road down to the city centre', 'Minibuses and taxis on the main road', 'A car helps on the steep roads'],
    schools: ['Schools across the lower area', 'More schools a short drive away in Bole'],
    health: ['Clinics in the lower area', 'Hospitals a short drive away'],
    everyday: ['Local markets and small shops', 'Supermarkets on the main road', 'Parks and open land nearby'],
    airportKm: 10,
  },
  Sarbet: {
    name: 'Sarbet',
    summary:
      'Sarbet is a quiet, green area in the south west. It is close to the African Union and to Old Airport. Many embassies, aid offices and staff homes are here, so the streets are calm and well kept.',
    bestFor: 'People who work with embassies or aid offices and want calm streets.',
    gettingAround: ['Short drive to the African Union', 'Main road to the city centre', 'Taxis and ride app cars'],
    schools: ['International schools nearby', 'Private schools inside the area'],
    health: ['Private hospitals and clinics', 'Chemists on the main road'],
    everyday: ['Supermarkets and cafés', 'Gyms and sports clubs', 'Quiet streets for walking'],
    airportKm: 6,
  },
  'Nifas Silk-Lafto': {
    name: 'Nifas Silk-Lafto',
    summary:
      'Nifas Silk-Lafto is a large area in the south west. It holds Old Airport, Mekanisa and many family homes. Prices are often lower than in Bole, and the area keeps a local, lived-in feel.',
    bestFor: 'Families who want a full home and a lower price than the centre.',
    gettingAround: ['Main roads to the centre and to Sarbet', 'Minibuses on the main roads', 'A car helps inside the area'],
    schools: ['Public and private schools in each part', 'More schools a short drive away'],
    health: ['Clinics across the area', 'Hospitals a short drive away'],
    everyday: ['Open markets and small shops', 'Supermarkets on the main roads', 'Local cafés and restaurants'],
    airportKm: 8,
  },
  'Addis Ketema': {
    name: 'Addis Ketema',
    summary:
      'Addis Ketema is the trading heart of the city. It holds Merkato, one of the largest open markets in Africa. Streets are very busy in the day, and goods move in and out all week.',
    bestFor: 'Traders and people who want the lowest prices close to the market.',
    gettingAround: ['Close to Merkato and the bus station', 'Many minibuses and blue taxis', 'Heavy traffic in the day'],
    schools: ['Public schools inside the area', 'Private schools nearby'],
    health: ['Public hospital and clinics', 'Many chemists in the market area'],
    everyday: ['Merkato market', 'Wholesale shops and banks', 'Cheap eating places'],
    airportKm: 9,
  },
};

/** The guide for a sub city. Unknown areas fall back to the whole city. */
export function areaFor(subCity?: string | null): AreaInfo {
  return (subCity && AREA_INFO[subCity]) || ADDIS;
}
