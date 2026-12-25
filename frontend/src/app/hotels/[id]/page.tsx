import Link from "next/link";
import { notFound } from "next/navigation";
import { AmenityChips } from "@/components/ui/AmenityChips";
import { PriceTag } from "@/components/ui/PriceTag";
import { RatingBadge } from "@/components/ui/RatingBadge";
import { getHotel } from "@/lib/api/data";

export default async function HotelPage({ params }: PageProps<"/hotels/[id]">) {
  const { id } = await params;
  const hotel = await getHotel(id);
  if (!hotel) notFound();

  return (
    <article className="space-y-5" data-testid="hotel-details">
      <Link href="/hotels" className="text-sm text-sky-700 hover:underline">← Danh sách khách sạn</Link>
      <header className="space-y-1">
        <div className="flex items-center gap-2">
          <h1 className="text-2xl font-bold" data-testid="hotel-name">{hotel.name}</h1>
          <RatingBadge rating={hotel.rating} />
        </div>
        <p className="text-slate-600" data-testid="hotel-address">
          {hotel.address}, {hotel.city}
        </p>
      </header>
      <div className="h-40 rounded-lg bg-gradient-to-br from-sky-100 to-emerald-100" aria-hidden="true" />
      {hotel.description && (
        <p className="text-slate-700" data-testid="hotel-description">{hotel.description}</p>
      )}
      <section className="space-y-2">
        <h2 className="font-semibold">Tiện nghi</h2>
        <AmenityChips amenities={hotel.amenities} />
      </section>
      <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-4">
        <PriceTag amount={hotel.pricePerNight} />
        <Link href={`/hotels/${hotel.id}/book`} className="rounded-md bg-sky-700 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-800" data-testid="book-now">
          Đặt phòng
        </Link>
      </div>
    </article>
  );
}
