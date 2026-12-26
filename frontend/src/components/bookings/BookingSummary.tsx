import Link from "next/link";
import type { Booking } from "@/lib/api/types";
import { formatDate, formatDateTime, formatVnd } from "@/lib/format";

export function BookingSummary({ booking }: { booking: Booking }) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 rounded-lg border border-slate-200 bg-white p-4 text-sm" data-testid="booking-summary">
      <dt className="text-slate-500">Khách sạn</dt>
      <dd data-testid="booking-hotel">
        <Link href={`/hotels/${booking.hotel.id}`} className="text-sky-700 hover:underline">
          {booking.hotel.name}
        </Link>{" "}
        · {booking.hotel.city}
      </dd>
      <dt className="text-slate-500">Nhận phòng</dt>
      <dd data-testid="booking-checkin">{formatDate(booking.checkIn)}</dd>
      <dt className="text-slate-500">Trả phòng</dt>
      <dd data-testid="booking-checkout">{formatDate(booking.checkOut)}</dd>
      <dt className="text-slate-500">Số đêm</dt>
      <dd data-testid="booking-nights">{booking.nights}</dd>
      <dt className="text-slate-500">Giá mỗi đêm</dt>
      <dd>{formatVnd(booking.pricePerNight)}</dd>
      <dt className="font-semibold">Tổng cộng</dt>
      <dd className="font-semibold text-sky-800" data-testid="booking-total">{formatVnd(booking.totalPrice)}</dd>
      <dt className="text-slate-500">Khách</dt>
      <dd data-testid="booking-guest">
        {booking.guestName} ({booking.guestEmail})
      </dd>
      <dt className="text-slate-500">Đặt lúc</dt>
      <dd>{formatDateTime(booking.createdAt)}</dd>
      {booking.cancelledAt && (
        <>
          <dt className="text-slate-500">Hủy lúc</dt>
          <dd data-testid="booking-cancelled-at">{formatDateTime(booking.cancelledAt)}</dd>
        </>
      )}
    </dl>
  );
}
