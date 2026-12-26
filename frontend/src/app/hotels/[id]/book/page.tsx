import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { BookingFlow } from "@/components/booking/BookingFlow";
import { PriceTag } from "@/components/ui/PriceTag";
import { getHotel } from "@/lib/api/data";
import { todayInVietnam } from "@/lib/format";

export const metadata: Metadata = { title: "Đặt phòng" };

export default async function BookHotelPage({ params }: PageProps<"/hotels/[id]/book">) {
  const { id } = await params;
  const hotel = await getHotel(id);
  if (!hotel) notFound();
  // "Today" belongs to the request, not to a prerender.
  await connection();
  const today = todayInVietnam();

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Đặt phòng</h1>
      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-4" data-testid="booking-hotel-summary">
        <div>
          <p className="font-semibold">{hotel.name}</p>
          <p className="text-sm text-slate-600">{hotel.address}, {hotel.city}</p>
        </div>
        <PriceTag amount={hotel.pricePerNight} />
      </div>
      <BookingFlow hotel={{ id: hotel.id, name: hotel.name, pricePerNight: hotel.pricePerNight }} today={today} />
    </div>
  );
}
