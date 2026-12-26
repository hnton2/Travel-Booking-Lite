import Link from "next/link";
import type { Hotel } from "@/lib/api/types";
import { AmenityChips } from "../ui/AmenityChips";
import { PriceTag } from "../ui/PriceTag";
import { RatingBadge } from "../ui/RatingBadge";

export function HotelCard({ hotel }: { hotel: Hotel }) {
  return (
    <li data-testid={`hotel-card-${hotel.id}`}>
      <Link
        href={`/hotels/${hotel.id}`}
        className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 transition hover:border-sky-400 hover:shadow-sm sm:flex-row sm:justify-between"
      >
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <h3 className="font-semibold text-slate-900" data-testid="hotel-name">{hotel.name}</h3>
            <RatingBadge rating={hotel.rating} />
          </div>
          <p className="text-sm text-slate-600" data-testid="hotel-city">
            {hotel.city} · {hotel.address}
          </p>
          <AmenityChips amenities={hotel.amenities} />
        </div>
        <PriceTag amount={hotel.pricePerNight} />
      </Link>
    </li>
  );
}
