'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { Check, ChevronDown } from 'lucide-react';
import { SUB_CITY_CENTERS } from '@/lib/utils/geo';
import { useT } from '@/components/language-provider';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { TourCapture, type TourRoomDraft } from '@/components/sell/tour-capture';

const SUB_CITIES = [
  'Bole', 'CMC', 'Kirkos', 'Yeka', 'Sarbet', 'Nifas Silk-Lafto', 'Addis Ketema',
  'Gulele', 'Lideta', 'Kolfe Keranio', 'Akaki Kality',
];

// The features a seller can choose. They pick as many as they need.
const FEATURE_GROUPS: { label: 'homeGroup' | 'shopOfficeGroup' | 'landGroup'; items: string[] }[] = [
  {
    label: 'homeGroup',
    items: [
      'Parking', 'Garden', 'Balcony', 'Roof terrace', 'Elevator', 'Furnished', 'Security',
      'Water tank', 'Generator', 'Solar power', 'Staff quarters', 'Store room', 'Laundry room',
      'Gym', 'Swimming pool', 'Borehole',
    ],
  },
  {
    label: 'shopOfficeGroup',
    items: ['Shop space', 'Office space', 'Road frontage'],
  },
  {
    label: 'landGroup',
    items: ['Title deed', 'Access road', 'Flat land'],
  },
];

// The map needs the browser, so it loads only in the browser.
function MapLoading() {
  const t = useT().sell;
  return (
    <div className="flex h-[300px] items-center justify-center rounded-md border bg-gray-100 text-sm text-gray-500">
      {t.loadingMap}
    </div>
  );
}

const PinPicker = dynamic(() => import('@/components/property/pin-picker'), {
  ssr: false,
  loading: () => <MapLoading />,
});

export function SellForm() {
  const t = useT().sell;
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [subCity, setSubCity] = useState('Bole');
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [features, setFeatures] = useState<string[]>([]);
  const [tourRooms, setTourRooms] = useState<TourRoomDraft[]>([]);
  // The price is kept as a grouped text, such as 1,500,000.
  const [price, setPrice] = useState('');
  const [featuresOpen, setFeaturesOpen] = useState(false);
  const featuresRef = useRef<HTMLDivElement>(null);

  const toggleFeature = (name: string) => {
    setFeatures((list) => (list.includes(name) ? list.filter((item) => item !== name) : [...list, name]));
  };

  // Close the feature dropdown when the user clicks somewhere else.
  useEffect(() => {
    if (!featuresOpen) return;
    const onDown = (event: MouseEvent) => {
      if (featuresRef.current && !featuresRef.current.contains(event.target as Node)) setFeaturesOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [featuresOpen]);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const formData = new FormData(e.currentTarget);

    // The 360 photos live in React state, so add them to the form here.
    tourRooms.forEach((room) => formData.append('tour_images', room.file, room.file.name));
    formData.set('tour_rooms', JSON.stringify(tourRooms.map((room) => ({ name: room.name }))));

    const res = await fetch('/api/properties', { method: 'POST', body: formData });
    const json = await res.json();
    setLoading(false);

    if (!res.ok) {
      if (res.status === 401) {
        router.push('/login');
        return;
      }
      setError(json.error || t.couldNotSubmit);
      return;
    }
    router.push('/dashboard?submitted=1');
    router.refresh();
  };

  return (
    <div className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-3xl font-bold">{t.listYourProperty}</h1>
      <p className="text-gray-600 mt-1">
        {t.intro}
      </p>

      <form onSubmit={submit} className="mt-8 space-y-8">
        <section className="space-y-4">
          <h2 className="text-xl font-semibold">{t.whatAreYouListing}</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="listing_type">{t.iWantTo}</Label>
              <select id="listing_type" name="listing_type" required defaultValue="sale" className="mt-1 rounded-md border p-2 w-full">
                <option value="sale">{t.sellProperty}</option>
                <option value="rent">{t.rentProperty}</option>
              </select>
            </div>
            <div>
              <Label htmlFor="property_type">{t.propertyType}</Label>
              <select id="property_type" name="property_type" required defaultValue="apartment" className="mt-1 rounded-md border p-2 w-full">
                <option value="apartment">{t.typeApartment}</option>
                <option value="house">{t.typeHouse}</option>
                <option value="villa">{t.typeVilla}</option>
                <option value="commercial">{t.typeCommercial}</option>
                <option value="land">{t.typeLand}</option>
              </select>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">{t.details}</h2>
          <div>
            <Label htmlFor="title">{t.title}</Label>
            <Input id="title" name="title" placeholder={t.titlePlaceholder} required />
          </div>
          <div>
            <Label htmlFor="description">{t.description}</Label>
            <Textarea id="description" name="description" required placeholder={t.descriptionPlaceholder} />
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <Label htmlFor="price">{t.price}</Label>
              <Input
                id="price"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                placeholder="1,500,000"
                value={price}
                onChange={(event) => {
                  const digits = event.target.value.replace(/[^0-9]/g, '').slice(0, 15);
                  setPrice(digits.replace(/\B(?=(\d{3})+(?!\d))/g, ','));
                }}
                required
              />
              <input type="hidden" name="price" value={price.replace(/,/g, '')} />
              <p className="mt-1 text-xs text-gray-500">
                {price ? `${t.priceShown} ${price}` : t.priceHintNumbers}
              </p>
            </div>
            <div>
              <Label htmlFor="area_sqm">{t.area}</Label>
              <Input id="area_sqm" name="area_sqm" type="number" min={0} />
            </div>
            <div>
              <Label htmlFor="bedrooms">{t.bedrooms}</Label>
              <Input id="bedrooms" name="bedrooms" type="number" min={0} />
            </div>
            <div>
              <Label htmlFor="bathrooms">{t.bathrooms}</Label>
              <Input id="bathrooms" name="bathrooms" type="number" min={0} />
            </div>
          </div>
          <div ref={featuresRef} className="relative">
            <Label htmlFor="features-button">{t.chooseFeatures}</Label>
            <button
              type="button"
              id="features-button"
              aria-expanded={featuresOpen}
              aria-haspopup="listbox"
              onClick={() => setFeaturesOpen((open) => !open)}
              className="mt-1 flex w-full items-center justify-between rounded-md border p-2 text-left text-sm"
            >
              <span className={features.length ? 'text-gray-900' : 'text-gray-500'}>
                {features.length === 0
                  ? t.chooseFeatures
                  : features.length === 1
                    ? features[0]
                    : `${features.length} ${t.featuresChosen}`}
              </span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-gray-500 transition-transform ${featuresOpen ? 'rotate-180' : ''}`} />
            </button>
            {featuresOpen && (
              <div
                role="listbox"
                aria-multiselectable="true"
                aria-label={t.featuresAria}
                className="absolute z-30 mt-1 max-h-80 w-full space-y-3 overflow-y-auto rounded-md border bg-white p-3 shadow-lg"
              >
                {FEATURE_GROUPS.map((group) => (
                  <div key={group.label}>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">{t[group.label]}</p>
                    <div className="flex flex-wrap gap-1.5">
                      {group.items.map((name) => {
                        const on = features.includes(name);
                        return (
                          <button
                            key={name}
                            type="button"
                            role="option"
                            aria-selected={on}
                            onClick={() => toggleFeature(name)}
                            className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-sm ${
                              on ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
                            }`}
                          >
                            {on && <Check className="h-3.5 w-3.5" />}
                            {(t.featureLabels as Record<string, string>)[name] || name}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
            <input type="hidden" name="features" value={features.join(',')} />
            {features.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {features.map((name) => (
                  <span key={name} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-700">
                    {(t.featureLabels as Record<string, string>)[name] || name}
                    <button
                      type="button"
                      aria-label={t.removeFeature.replace('{name}', (t.featureLabels as Record<string, string>)[name] || name)}
                      onClick={() => toggleFeature(name)}
                      className="!min-h-0 !min-w-0 rounded-full p-0.5 hover:bg-blue-100"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}
            <p className="text-xs text-gray-500 mt-1">{t.openListChoose}</p>
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">{t.location}</h2>
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <Label htmlFor="address">{t.addressOrLandmark}</Label>
              <Input id="address" name="address" placeholder={t.addressPlaceholder} />
            </div>
            <div>
              <Label htmlFor="sub_city">{t.subCity}</Label>
              <select
                id="sub_city"
                name="sub_city"
                value={subCity}
                onChange={(event) => {
                  setSubCity(event.target.value);
                  setPoint(null);
                }}
                className="mt-1 rounded-md border p-2 w-full"
              >
                {SUB_CITIES.map((city) => <option key={city} value={city}>{city}</option>)}
              </select>
            </div>
          </div>
          <div>
            <Label htmlFor="city">{t.city}</Label>
            <Input id="city" name="city" defaultValue="Addis Ababa" />
          </div>
          <div>
            <Label>{t.exactPlaceOnMap}</Label>
            <p className="mb-2 text-xs text-gray-500">
              {t.mapNote}
            </p>
            <PinPicker
              value={point}
              onChange={setPoint}
              center={{
                lat: (SUB_CITY_CENTERS[subCity] || SUB_CITY_CENTERS.Bole)[0],
                lng: (SUB_CITY_CENTERS[subCity] || SUB_CITY_CENTERS.Bole)[1],
              }}
            />
          </div>
        </section>

        <section className="space-y-4">
          <h2 className="text-xl font-semibold">{t.media}</h2>
          <div>
            <Label htmlFor="images">{t.photos}</Label>
            <Input id="images" name="images" type="file" accept="image/*" multiple />
            <p className="text-xs text-gray-500 mt-1">{t.photosHint}</p>
          </div>
          <div>
            <Label>{t.walkthrough3dOptional}</Label>
            <div className="mt-1">
              <TourCapture value={tourRooms} onChange={setTourRooms} />
            </div>
          </div>
          <div>
            <Label htmlFor="tour_url">{t.videoTourLinkOptional}</Label>
            <Input id="tour_url" name="tour_url" placeholder={t.videoTourPlaceholder} />
            <p className="text-xs text-gray-500 mt-1">{t.videoTourHint}</p>
          </div>
        </section>

        {error && <p className="text-sm text-red-600">{error}</p>}
        <Button type="submit" size="lg" disabled={loading}>
          {loading ? t.submitting : t.submitForReview}
        </Button>
      </form>
    </div>
  );
}
