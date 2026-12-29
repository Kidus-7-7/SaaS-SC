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
  Gulele: {
    name: 'Gulele',
    summary:
      'Gulele is in the north west, on the lower slopes of Entoto. It holds Shiro Meda and the main campus of Addis Ababa University at Sidist Kilo. Old homes, churches and new apartment blocks sit side by side.',
    bestFor: 'Students, university staff and people who want an old, central area at a fair price.',
    gettingAround: ['Main roads down to the centre', 'Many minibuses and blue taxis', 'A car helps on the steep roads'],
    schools: ['Public and private schools across the area', 'University campus at Sidist Kilo'],
    health: ['Hospitals and clinics near Sidist Kilo', 'Many chemists on the main roads'],
    everyday: ['Shiro Meda market for clothes and food', 'Small shops and supermarkets', 'Cafés near the university'],
    airportKm: 13,
  },
  Lideta: {
    name: 'Lideta',
    summary:
      'Lideta sits just west of the centre. It holds the old Lideta church, former factory land and many new tall apartment blocks. The area is busy in the day and close to the main offices and markets.',
    bestFor: 'People who want a short trip to the centre and a new apartment at a lower price.',
    gettingAround: ['Short ride to the centre', 'Minibuses and blue taxis on every main road', 'Good road links to the ring road'],
    schools: ['Public and private schools inside the area', 'Colleges a short drive away'],
    health: ['Hospitals and clinics near the centre', 'Chemists on the main roads'],
    everyday: ['Lideta market and small shops', 'Supermarkets and banks', 'Cafés and eating places'],
    airportKm: 8,
  },
  'Kolfe Keranio': {
    name: 'Kolfe Keranio',
    summary:
      'Kolfe Keranio is a large area in the west and holds one of the biggest populations in the city. It mixes new condominium blocks, old homes and small workshops. Prices are often lower than in the centre.',
    bestFor: 'Families who want more space for a lower price and do not need to live in the centre.',
    gettingAround: ['Main road to the centre and to the west', 'Minibuses on the main roads', 'A car helps inside the area'],
    schools: ['Public and private schools in each part', 'More schools a short drive away'],
    health: ['Health centres and clinics across the area', 'Hospitals a short drive away'],
    everyday: ['Open markets and small shops', 'Supermarkets on the main road', 'Cheap eating places and cafés'],
    airportKm: 12,
  },
  'Akaki Kality': {
    name: 'Akaki Kality',
    summary:
      'Akaki Kality is in the far south, where the city meets open land. It holds factories, warehouses and the Kality dry port, and the light rail ends here. Land is cheaper and the air is quieter than in the centre.',
    bestFor: 'Workers in the factories and warehouse parks, and people who want cheap land and a quiet street.',
    gettingAround: ['Light rail line ends at Kality', 'Main road north to the centre', 'Minibuses and a car inside the area'],
    schools: ['Public schools in each part', 'Private schools near the main road'],
    health: ['Health centres and clinics', 'Hospitals a short drive north'],
    everyday: ['Local markets and small shops', 'Supermarkets near the main road', 'Fuel stations and workshops'],
    airportKm: 10,
  },
};

/** The guide for a sub city. Unknown areas fall back to the whole city. */
export function areaFor(subCity?: string | null): AreaInfo {
  if (!subCity) return ADDIS;
  const key = subCity.trim();
  if (AREA_INFO[key]) return AREA_INFO[key];
  // Some records store the name with a different case or spacing.
  const flat = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '');
  const hit = Object.keys(AREA_INFO).find((k) => flat(k) === flat(key));
  return hit ? AREA_INFO[hit] : ADDIS;
}
