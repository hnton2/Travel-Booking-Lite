import { notFound } from "next/navigation";
import { BookingStatusBadge } from "@/components/bookings/BookingStatusBadge";
import { BookingSummary } from "@/components/bookings/BookingSummary";
import { CancelBookingButton } from "@/components/bookings/CancelBookingButton";
import { getBooking } from "@/lib/api/data";
import { BOOKING_ID, normalizeBookingId } from "@/lib/search-params";

export default async function BookingPage({ params, searchParams }: PageProps<"/bookings/[id]">) {
  const id = normalizeBookingId(decodeURIComponent((await params).id));
  if (!BOOKING_ID.test(id)) notFound();
  const booking = await getBooking(id);
  if (!booking) notFound();
  const justCreated = (await searchParams).created === "1";

  return (
    <div className="space-y-5" data-testid="booking-details">
      {justCreated && booking.status === "CONFIRMED" && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-900" data-testid="booking-confirmation">
          Đặt phòng thành công! Lưu lại mã <strong>{booking.id}</strong> để tra cứu hoặc hủy sau này.
        </div>
      )}
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold" data-testid="booking-id">{booking.id}</h1>
        <BookingStatusBadge status={booking.status} />
      </div>
      <BookingSummary booking={booking} />
      {booking.status === "CONFIRMED" && <CancelBookingButton bookingId={booking.id} />}
    </div>
  );
}
