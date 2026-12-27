import { Heart, Star, MapPin } from "lucide-react";
import { Link } from "react-router-dom";
import type { Hotel } from "../types/hotel";
import { money } from "@/shared/lib/money";
export function HotelCard({
  hotel: h,
  saved,
  toggle,
}: {
  hotel: Hotel;
  saved: boolean;
  toggle: () => void;
}) {
  return (
    <article className="relative">
      <Link to={"/hotels/" + h.id}>
        <img
          className="aspect-[1.63] w-full rounded-2xl object-cover"
          src={h.image}
          alt=""
        />
        <div className="mt-4 flex items-center justify-between">
          <h3>{h.name}</h3>
          <span className="flex items-center gap-1 text-sm font-bold">
            <Star size={16} fill="#e9a63a" color="#e9a63a" />
            {h.rating}
          </span>
        </div>
        <div className="flex items-center gap-1 mt-1 text-sm text-stone-500">
          <MapPin size={15} />
          {h.city}, Vietnam
        </div>
        <p className="mt-3">
          <strong>{money(h.pricePerNight)}</strong>{" "}
          <span className="text-sm text-stone-500">/ night</span>
        </p>
      </Link>
      <button
        className="save"
        aria-label={"Save " + h.name}
        aria-pressed={saved}
        onClick={toggle}
      >
        <Heart size={19} fill={saved ? "currentColor" : "none"} />
      </button>
    </article>
  );
}
