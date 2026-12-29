import Image from 'next/image';
import Link from 'next/link';
import { Bed, Bath, Square, MapPin, Eye, Images } from 'lucide-react';
import { formatCurrency } from '@/lib/utils/format';
import { imageAtWidth, isRemoteImage } from '@/lib/utils/images';

export type CardProperty = {
  id: string;
  title: string;
  price: number;
  listing_type: string;
  property_type: string;
  bedrooms: number;
  bathrooms: number;
  area_sqm: number;
  address: string;
  sub_city: string;
  city: string;
  images: string[];
  featured?: boolean;
  views?: number;
};

export function PropertyCard({ property }: { property: CardProperty | any }) {
  const image = property.images?.[0];
  return (
    <div className="group relative rounded-2xl bg-white ring-1 ring-black/5 shadow-card overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-soft">
      <Link href={`/properties/${property.id}`} className="block">
        <div className="relative aspect-[4/3] bg-gray-100 overflow-hidden">
          {image ? (
            <Image
              src={imageAtWidth(image, 640, 60)}
              alt={property.title}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
              unoptimized={isRemoteImage(image)}
              className="object-cover transition-transform duration-500 group-hover:scale-[1.04]"
            />
          ) : (
            <div className="h-full w-full flex items-center justify-center text-sm text-gray-400">No image</div>
          )}
          <div className="absolute inset-x-0 top-0 h-20 bg-gradient-to-b from-black/35 to-transparent" />
          <span className="absolute top-3 right-3 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-gray-800 backdrop-blur">
            For {property.listing_type === 'rent' ? 'Rent' : 'Sale'}
          </span>
          {property.featured && (
            <span className="absolute top-3 left-3 rounded-full bg-amber-400 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-amber-950 shadow-sm">
              Featured
            </span>
          )}
          {property.images?.length > 1 && (
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur">
              <Images className="h-3.5 w-3.5" />
              {property.images.length} photos
            </span>
          )}
        </div>
        <div className="p-5">
          <p className="font-display text-xl font-extrabold tracking-tight text-gray-900">
            {formatCurrency(property.price)}
            {property.listing_type === 'rent' && <span className="text-sm font-medium text-gray-500">/month</span>}
          </p>
          <h3 className="mt-1 truncate text-[15px] font-semibold text-gray-700">{property.title}</h3>
          <p className="mt-2 flex items-center text-[13px] text-gray-500">
            <MapPin className="h-3.5 w-3.5 mr-1.5 shrink-0" />
            <span className="truncate">{property.sub_city || property.address}, {property.city}</span>
          </p>
          <div className="mt-4 flex items-center gap-3 text-[13px] text-gray-600">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-50 px-2 py-1">
              <Bed className="h-3.5 w-3.5 text-gray-400" />{property.bedrooms}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-50 px-2 py-1">
              <Bath className="h-3.5 w-3.5 text-gray-400" />{property.bathrooms}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-gray-50 px-2 py-1">
              <Square className="h-3.5 w-3.5 text-gray-400" />{property.area_sqm} m²
            </span>
            {typeof property.views === 'number' && (
              <span className="ml-auto inline-flex items-center text-gray-400">
                <Eye className="h-3.5 w-3.5 mr-1" />{property.views}
              </span>
            )}
          </div>
        </div>
      </Link>
    </div>
  );
}
