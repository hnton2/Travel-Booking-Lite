import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import { getHotel } from "../api/hotels";
import type { Hotel } from "../types/hotel";
export function HotelDetail({
  id,
  reservation,
}: {
  id: string;
  reservation: (hotel: Hotel) => ReactNode;
}) {
  const { data: h, isPending } = useQuery({
    queryKey: ["hotel", id],
    queryFn: () => getHotel(id),
  });
  return (
    <>
      <Link to="/">← All stays</Link>
      {h ? (
        <div className="my-6 grid gap-8 md:grid-cols-[1.5fr_1fr]">
          <section>
            <img
              className="w-full aspect-[1.6] object-cover rounded-2xl"
              src={h.image}
              alt={h.name}
            />
            <h2 className="mt-5">{h.name}</h2>
            <strong>
              {h.city}, Vietnam · ★ {h.rating}
            </strong>
            <p className="my-5">{h.description}</p>
            {h.amenities.join(" · ")}
          </section>
          {reservation(h)}
        </div>
      ) : (
        <p>{isPending ? "Loading…" : "Unable to load hotel."}</p>
      )}
    </>
  );
}
