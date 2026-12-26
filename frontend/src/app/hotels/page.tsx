import type { Metadata } from "next";
import { HotelCard } from "@/components/hotels/HotelCard";
import { HotelSearchForm } from "@/components/hotels/HotelSearchForm";
import { StateMessage } from "@/components/ui/StateMessage";
import { searchHotels } from "@/lib/api/data";
import { parseHotelSearch } from "@/lib/search-params";

export const metadata: Metadata = { title: "Khách sạn" };

export default async function HotelsPage({ searchParams }: PageProps<"/hotels">) {
  const query = parseHotelSearch(await searchParams);
  const { items, total } = await searchHotels(query);

  return (
    <div className="space-y-5">
      <HotelSearchForm defaults={query} />
      {items.length === 0 ? (
        <StateMessage title="Không có khách sạn phù hợp" testId="empty-state">
          <p>Thử tìm thành phố khác hoặc nới rộng khoảng giá.</p>
        </StateMessage>
      ) : (
        <>
          <p className="text-sm text-slate-600" data-testid="result-summary">
            {total > items.length
              ? `Hiển thị ${items.length} trên ${total} khách sạn, giá thấp xếp trước. Lọc hẹp hơn để xem phần còn lại.`
              : `${total} khách sạn, giá thấp xếp trước.`}
          </p>
          <ul className="space-y-3" data-testid="hotel-list">
            {items.map((hotel) => (
              <HotelCard key={hotel.id} hotel={hotel} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
