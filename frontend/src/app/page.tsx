import { HotelSearchForm } from "@/components/hotels/HotelSearchForm";

export default function HomePage() {
  return (
    <div className="space-y-6">
      <section className="rounded-xl bg-gradient-to-r from-sky-900 to-sky-700 px-6 py-10 text-white">
        <h1 className="text-3xl font-bold">Tìm khách sạn cho chuyến đi của bạn</h1>
        <p className="mt-2 text-sky-100">Tìm theo thành phố và khoảng giá, xem chi tiết và đặt phòng trong vài bước.</p>
      </section>
      <HotelSearchForm />
    </div>
  );
}
