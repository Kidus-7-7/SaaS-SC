import Image from 'next/image';
import Link from 'next/link';
import { Bed, Bath, Square, MapPin, Eye } from 'lucide-react';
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
    <div className="group rounded-lg border bg-white overflow-hidden hover:shadow-md transition-shadow">
      <Link href={`/properties/${property.id}`} className="block">
        <div className="relative h-48 bg-gray-100">
          {image ? (
            <Image
              src={imageAtWidth(image, 480, 60)}
              alt={property.title}
              fill
              sizes="(max-width: 768px) 100vw, (max-width: 1280px) 50vw, 33vw"
              unoptimized={isRemoteImage(image)}
              className="object-cover group-hover:scale-[1.02] transition-transform"
            />
          ) : (
            <div className="h-full w-full flex items-center justify-center text-sm text-gray-400">No image</div>
          )}
          <span className="absolute top-2 right-2 rounded bg-white/95 px-2 py-1 text-xs font-semibold capitalize">
            For {property.listing_type === 'rent' ? 'Rent' : 'Sale'}
          </span>
          {property.featured && (
            <span className="absolute top-2 left-2 rounded bg-amber-400 px-2 py-1 text-xs font-semibold text-black">
              Featured
            </span>
          )}
          {property.images?.length > 1 && (
            <span className="absolute bottom-2 right-2 rounded bg-black/70 px-2 py-1 text-xs font-semibold text-white">
              {property.images.length} photos
            </span>
          )}
        </div>
        <div className="p-4">
          <h3 className="font-semibold truncate">{property.title}</h3>
          <p className="mt-1 font-bold">
            {formatCurrency(property.price)}
            {property.listing_type === 'rent' && <span className="text-sm font-normal text-gray-500">/month</span>}
          </p>
          <p className="mt-1 flex items-center text-sm text-gray-500">
            <MapPin className="h-4 w-4 mr-1 shrink-0" />
            <span className="truncate">{property.sub_city || property.address}, {property.city}</span>
          </p>
          <div className="mt-3 flex items-center gap-4 text-sm text-gray-600">
            {property.bedrooms > 0 && <span className="flex items-center"><Bed className="h-4 w-4 mr-1" />{property.bedrooms}</span>}
            {property.bathrooms > 0 && <span className="flex items-center"><Bath className="h-4 w-4 mr-1" />{property.bathrooms}</span>}
            <span className="flex items-center"><Square className="h-4 w-4 mr-1" />{property.area_sqm} m²</span>
            {typeof property.views === 'number' && (
              <span className="flex items-center ml-auto text-gray-400"><Eye className="h-4 w-4 mr-1" />{property.views}</span>
            )}
          </div>
        </div>
      </Link>
    </div>
  );
}
