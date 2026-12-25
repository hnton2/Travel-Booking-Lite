import { amenityLabel } from "@/lib/format";

export function AmenityChips({ amenities }: { amenities: string[] }) {
  if (amenities.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-1.5" data-testid="amenities">
      {amenities.map((amenity) => (
        <li key={amenity} className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700">
          {amenityLabel(amenity)}
        </li>
      ))}
    </ul>
  );
}
